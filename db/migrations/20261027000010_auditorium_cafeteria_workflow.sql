-- Migration: 20261027000010_auditorium_cafeteria_workflow.sql
-- Description: Multi-stage workflow support for RUET Central Auditorium & Central Cafeteria
-- (DSW initial approval -> Bank deposit receipt upload -> Venue In-Charge approval -> Auto-confirm + Security Office notification).

-- 1. Schema extensions
ALTER TABLE public.approval_workflows
    ADD COLUMN IF NOT EXISTS notify_security_on_approval BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.approval_workflow_steps
    ADD COLUMN IF NOT EXISTS requires_payment_receipt BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.booking_requests
    ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'not_required'
        CHECK (payment_status IN ('not_required', 'pending_upload', 'submitted', 'verified')),
    ADD COLUMN IF NOT EXISTS payment_challan_no TEXT,
    ADD COLUMN IF NOT EXISTS payment_amount NUMERIC(10, 2),
    ADD COLUMN IF NOT EXISTS payment_receipt_path TEXT,
    ADD COLUMN IF NOT EXISTS payment_receipt_filename TEXT,
    ADD COLUMN IF NOT EXISTS payment_receipt_mime TEXT,
    ADD COLUMN IF NOT EXISTS payment_submitted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS security_notified_at TIMESTAMPTZ;

-- 2. Expand RLS visibility for multi-unit workflow step approvers & notified Security Office officers
DROP POLICY IF EXISTS "Approvers can view routed request timeline" ON public.approval_actions;
CREATE POLICY "Approvers can view routed request timeline" ON public.approval_actions
    FOR SELECT USING (
        public.is_super_admin() OR
        EXISTS (
            SELECT 1 FROM public.booking_requests br
            JOIN public.rooms r ON r.id = br.room_id
            WHERE br.id = approval_actions.booking_request_id
              AND (
                  public.has_scoped_role('department_admin', 'facility_unit', r.owner_unit_id) OR
                  public.has_scoped_role('facility_admin', 'facility_unit', r.owner_unit_id) OR
                  public.has_scoped_role('approver', 'facility_unit', r.owner_unit_id) OR
                  EXISTS (
                      SELECT 1 FROM public.approval_workflow_steps aws
                      WHERE aws.workflow_id = r.approval_workflow_id
                        AND aws.is_active = TRUE
                        AND aws.approver_scope_unit_id IS NOT NULL
                        AND (
                            public.has_scoped_role('department_admin', 'facility_unit', aws.approver_scope_unit_id) OR
                            public.has_scoped_role('facility_admin', 'facility_unit', aws.approver_scope_unit_id) OR
                            public.has_scoped_role('approver', 'facility_unit', aws.approver_scope_unit_id)
                        )
                  )
              )
        )
    );

DROP POLICY IF EXISTS "Approvers can view routed booking requests" ON public.booking_requests;
CREATE POLICY "Approvers can view routed booking requests" ON public.booking_requests
    FOR SELECT USING (
        public.is_super_admin() OR
        EXISTS (
            SELECT 1 FROM public.rooms r
            WHERE r.id = booking_requests.room_id
              AND (
                  public.has_scoped_role('department_admin', 'facility_unit', r.owner_unit_id) OR
                  public.has_scoped_role('facility_admin', 'facility_unit', r.owner_unit_id) OR
                  public.has_scoped_role('approver', 'facility_unit', r.owner_unit_id) OR
                  EXISTS (
                      SELECT 1 FROM public.approval_workflow_steps aws
                      WHERE aws.workflow_id = r.approval_workflow_id
                        AND aws.is_active = TRUE
                        AND aws.approver_scope_unit_id IS NOT NULL
                        AND (
                            public.has_scoped_role('department_admin', 'facility_unit', aws.approver_scope_unit_id) OR
                            public.has_scoped_role('facility_admin', 'facility_unit', aws.approver_scope_unit_id) OR
                            public.has_scoped_role('approver', 'facility_unit', aws.approver_scope_unit_id)
                        )
                  )
              )
        )
    );

-- 3. Update can_act_on_request to block approval while waiting on bank receipt upload
CREATE OR REPLACE FUNCTION public.can_act_on_request(p_request_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_uid UUID := public.current_app_user_id();
    v_req public.booking_requests;
    v_room public.rooms;
    v_step public.approval_workflow_steps;
    v_scope UUID;
BEGIN
    IF v_uid IS NULL THEN
        RETURN FALSE;
    END IF;

    SELECT * INTO v_req FROM public.booking_requests WHERE id = p_request_id;
    IF NOT FOUND OR v_req.status NOT IN ('submitted', 'under_review') THEN
        RETURN FALSE;
    END IF;

    IF v_req.payment_status = 'pending_upload' THEN
        RETURN FALSE;
    END IF;

    IF public.is_super_admin() THEN
        RETURN TRUE;
    END IF;

    IF v_req.applicant_user_id = v_uid THEN
        RETURN FALSE;
    END IF;

    SELECT * INTO v_room FROM public.rooms WHERE id = v_req.room_id;

    IF v_room.approval_workflow_id IS NOT NULL THEN
        SELECT * INTO v_step FROM public.approval_workflow_steps
        WHERE workflow_id = v_room.approval_workflow_id
          AND step_order = v_req.current_step_order
          AND is_active = TRUE;
    END IF;

    IF v_step.id IS NULL THEN
        RETURN public.has_scoped_role('department_admin', 'facility_unit', v_room.owner_unit_id)
            OR public.has_scoped_role('facility_admin', 'facility_unit', v_room.owner_unit_id)
            OR public.has_scoped_role('approver', 'facility_unit', v_room.owner_unit_id);
    END IF;

    v_scope := COALESCE(v_step.approver_scope_unit_id, v_room.owner_unit_id);
    IF v_step.approver_role_key = 'super_admin' THEN
        RETURN FALSE;
    END IF;

    RETURN public.has_scoped_role(v_step.approver_role_key, 'facility_unit', v_scope);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 4. Update create_booking_request to capture multi-stage & security flags in workflow_snapshot
CREATE OR REPLACE FUNCTION public.create_booking_request(
    p_room_id UUID,
    p_mode TEXT,
    p_organization_id UUID,
    p_event_title TEXT,
    p_purpose TEXT,
    p_attendees INTEGER,
    p_start_at TIMESTAMPTZ,
    p_end_at TIMESTAMPTZ,
    p_setup_notes TEXT DEFAULT NULL,
    p_is_draft BOOLEAN DEFAULT FALSE,
    p_requested_facilities JSONB DEFAULT '[]'::jsonb,
    p_rules_accepted BOOLEAN DEFAULT TRUE
)
RETURNS UUID AS $$
DECLARE
    v_uid UUID := public.current_app_user_id();
    v_profile public.profiles;
    v_room public.rooms;
    v_unit public.facility_units;
    v_org public.organizations;
    v_membership public.organization_memberships;
    v_minutes NUMERIC;
    v_local_start TIMESTAMP;
    v_local_end TIMESTAMP;
    v_has_rules BOOLEAN;
    v_workflow public.approval_workflows;
    v_steps JSONB := '[]'::jsonb;
    v_id UUID;
    v_code TEXT;
    v_status TEXT;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Please sign in to request a room';
    END IF;

    SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profile not found';
    END IF;
    IF v_profile.institutional_status IN ('rejected', 'suspended') THEN
        RAISE EXCEPTION 'Your account is not allowed to make booking requests';
    END IF;

    IF p_mode NOT IN ('individual', 'organization') THEN
        RAISE EXCEPTION 'Invalid booking mode';
    END IF;

    IF COALESCE(TRIM(p_event_title), '') = '' OR COALESCE(TRIM(p_purpose), '') = '' THEN
        RAISE EXCEPTION 'Event title and purpose are required';
    END IF;

    IF p_end_at <= p_start_at THEN
        RAISE EXCEPTION 'End time must be after start time';
    END IF;

    IF NOT p_is_draft AND COALESCE(p_rules_accepted, FALSE) = FALSE THEN
        RAISE EXCEPTION 'You must accept the room rules before submitting';
    END IF;

    SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id AND is_active = TRUE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Room not found';
    END IF;
    IF v_room.booking_enabled = FALSE THEN
        RAISE EXCEPTION 'Booking is not enabled for this room yet';
    END IF;

    IF p_attendees IS NULL OR p_attendees < 1 THEN
        RAISE EXCEPTION 'Expected attendees must be at least 1';
    END IF;
    IF p_attendees > v_room.capacity THEN
        RAISE EXCEPTION 'Expected attendees exceed room capacity (%)', v_room.capacity;
    END IF;

    v_minutes := EXTRACT(EPOCH FROM (p_end_at - p_start_at)) / 60;
    IF v_minutes < v_room.min_duration_minutes OR v_minutes > v_room.max_duration_minutes THEN
        RAISE EXCEPTION 'Duration must be between % and % minutes', v_room.min_duration_minutes, v_room.max_duration_minutes;
    END IF;

    IF NOT p_is_draft THEN
        IF p_start_at <= NOW() THEN
            RAISE EXCEPTION 'Start time must be in the future';
        END IF;
        IF p_start_at > NOW() + (v_room.advance_booking_days || ' days')::interval THEN
            RAISE EXCEPTION 'This room can only be booked % days in advance', v_room.advance_booking_days;
        END IF;

        v_local_start := p_start_at AT TIME ZONE 'Asia/Dhaka';
        v_local_end := p_end_at AT TIME ZONE 'Asia/Dhaka';
        SELECT EXISTS (SELECT 1 FROM public.room_availability_rules WHERE room_id = p_room_id AND is_available = TRUE)
            INTO v_has_rules;
        IF v_has_rules THEN
            IF v_local_start::date <> v_local_end::date OR NOT EXISTS (
                SELECT 1 FROM public.room_availability_rules rule
                WHERE rule.room_id = p_room_id
                  AND rule.is_available = TRUE
                  AND rule.day_of_week = EXTRACT(DOW FROM v_local_start)::int
                  AND rule.start_time <= v_local_start::time
                  AND rule.end_time >= v_local_end::time
                  AND (rule.effective_from IS NULL OR rule.effective_from <= v_local_start::date)
                  AND (rule.effective_until IS NULL OR rule.effective_until >= v_local_start::date)
            ) THEN
                RAISE EXCEPTION 'The room is not open for booking during the selected time';
            END IF;
        END IF;

        IF EXISTS (
            SELECT 1 FROM public.room_blocks
            WHERE room_id = p_room_id AND start_at < p_end_at AND end_at > p_start_at
        ) THEN
            RAISE EXCEPTION 'The room is blocked during the selected time';
        END IF;

        IF EXISTS (
            SELECT 1 FROM public.confirmed_bookings
            WHERE room_id = p_room_id AND status = 'confirmed'
              AND start_at < p_end_at + (v_room.buffer_after_minutes || ' minutes')::interval
              AND end_at > p_start_at - (v_room.buffer_before_minutes || ' minutes')::interval
        ) THEN
            RAISE EXCEPTION 'The room is already booked during the selected time';
        END IF;
    END IF;

    IF p_mode = 'organization' THEN
        IF p_organization_id IS NULL THEN
            RAISE EXCEPTION 'Select an organization';
        END IF;
        SELECT o.* INTO v_org FROM public.organizations o
        WHERE o.id = p_organization_id AND o.verification_status = 'verified';
        IF NOT FOUND THEN
            RAISE EXCEPTION 'ORGANIZATION_NOT_VERIFIED: This organization is not verified';
        END IF;
        SELECT m.* INTO v_membership FROM public.organization_memberships m
        WHERE m.organization_id = p_organization_id
          AND m.user_id = v_uid
          AND m.membership_status = 'active'
          AND m.can_apply_for_bookings = TRUE
          AND (m.valid_until IS NULL OR m.valid_until > NOW());
        IF NOT FOUND THEN
            RAISE EXCEPTION 'BOOKING_PERMISSION_REQUIRED: You are not authorized to book for this organization';
        END IF;
    ELSE
        p_organization_id := NULL;
    END IF;

    SELECT * INTO v_unit FROM public.facility_units WHERE id = v_room.owner_unit_id;
    IF v_room.approval_workflow_id IS NOT NULL THEN
        SELECT * INTO v_workflow FROM public.approval_workflows WHERE id = v_room.approval_workflow_id;
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'step_order', s.step_order,
            'step_name', s.step_name,
            'approver_role_key', s.approver_role_key,
            'approver_scope_unit_id', s.approver_scope_unit_id,
            'required_approval_count', s.required_approval_count,
            'requires_payment_receipt', COALESCE(s.requires_payment_receipt, FALSE)
        ) ORDER BY s.step_order), '[]'::jsonb)
        INTO v_steps
        FROM public.approval_workflow_steps s
        WHERE s.workflow_id = v_room.approval_workflow_id AND s.is_active = TRUE;
    END IF;

    v_code := 'RR-' || TO_CHAR(NOW() AT TIME ZONE 'Asia/Dhaka', 'YYMMDD') || '-' || UPPER(SUBSTR(MD5(RANDOM()::text || CLOCK_TIMESTAMP()::text), 1, 5));
    v_status := CASE WHEN p_is_draft THEN 'draft' ELSE 'submitted' END;

    INSERT INTO public.booking_requests (
        request_code, applicant_user_id, booking_mode, organization_id, room_id,
        event_title, purpose, expected_attendees, start_at, end_at, setup_notes,
        requested_facilities, rules_accepted,
        applicant_contact_snapshot, workflow_snapshot, room_owner_snapshot, organization_snapshot,
        status, current_step_order, submitted_at
    ) VALUES (
        v_code, v_uid, p_mode, p_organization_id, p_room_id,
        TRIM(p_event_title), TRIM(p_purpose), p_attendees, p_start_at, p_end_at,
        NULLIF(TRIM(COALESCE(p_setup_notes, '')), ''),
        COALESCE(p_requested_facilities, '[]'::jsonb),
        COALESCE(p_rules_accepted, FALSE),
        jsonb_build_object(
            'full_name', v_profile.full_name,
            'email', v_profile.email_normalized,
            'student_or_staff_id', v_profile.student_or_staff_id,
            'user_category', v_profile.user_category,
            'department_id', v_profile.department_id
        ),
        jsonb_build_object(
            'workflow_id', v_workflow.id,
            'workflow_name', v_workflow.name,
            'workflow_version', v_workflow.version,
            'notify_security_on_approval', COALESCE(v_workflow.notify_security_on_approval, FALSE),
            'steps', v_steps
        ),
        jsonb_build_object('unit_id', v_unit.id, 'unit_name', v_unit.name, 'unit_type', v_unit.unit_type),
        CASE WHEN v_org.id IS NULL THEN NULL ELSE jsonb_build_object(
            'organization_id', v_org.id,
            'name', v_org.name,
            'slug', v_org.slug,
            'applicant_org_role', v_membership.organization_role
        ) END,
        v_status, 1, CASE WHEN p_is_draft THEN NULL ELSE NOW() END
    ) RETURNING id INTO v_id;

    IF NOT p_is_draft THEN
        INSERT INTO public.approval_actions (booking_request_id, step_order, actor_id, action)
        VALUES (v_id, 1, v_uid, 'submitted');

        INSERT INTO public.notifications (recipient_user_id, channel, event_type, title, body, payload, idempotency_key)
        VALUES (
            v_uid, 'in_app', 'booking.submitted', 'Request submitted',
            v_code || ' for ' || v_room.name || ' is waiting for review.',
            jsonb_build_object('request_id', v_id),
            'booking.submitted:' || v_id::text || ':' || v_uid::text
        ) ON CONFLICT (idempotency_key) DO NOTHING;

        INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, changes_after)
        VALUES (v_uid, 'booking.submit', 'booking_request', v_id,
                jsonb_build_object('room_id', p_room_id, 'start_at', p_start_at, 'end_at', p_end_at, 'mode', p_mode));
    ELSE
        INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, changes_after)
        VALUES (v_uid, 'booking.draft_saved', 'booking_request', v_id,
                jsonb_build_object('room_id', p_room_id, 'start_at', p_start_at, 'end_at', p_end_at, 'mode', p_mode));
    END IF;

    RETURN v_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Update submit_booking_draft to capture the same workflow_snapshot fields
CREATE OR REPLACE FUNCTION public.submit_booking_draft(p_request_id UUID)
RETURNS VOID AS $$
DECLARE
    v_uid UUID := public.current_app_user_id();
    v_req public.booking_requests;
    v_room public.rooms;
    v_unit public.facility_units;
    v_org public.organizations;
    v_membership public.organization_memberships;
    v_workflow public.approval_workflows;
    v_steps JSONB := '[]'::jsonb;
    v_local_start TIMESTAMP;
    v_local_end TIMESTAMP;
    v_has_rules BOOLEAN;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Please sign in';
    END IF;

    SELECT * INTO v_req FROM public.booking_requests WHERE id = p_request_id FOR UPDATE;
    IF NOT FOUND OR v_req.applicant_user_id IS DISTINCT FROM v_uid THEN
        RAISE EXCEPTION 'Request not found';
    END IF;
    IF v_req.status <> 'draft' THEN
        RAISE EXCEPTION 'Only draft requests can be submitted';
    END IF;
    IF NOT COALESCE(v_req.rules_accepted, FALSE) THEN
        RAISE EXCEPTION 'You must accept the room rules before submitting';
    END IF;

    SELECT * INTO v_room FROM public.rooms WHERE id = v_req.room_id AND is_active = TRUE;
    IF NOT FOUND OR v_room.booking_enabled = FALSE THEN
        RAISE EXCEPTION 'Booking is not enabled for this room';
    END IF;

    IF v_req.start_at <= NOW() THEN
        RAISE EXCEPTION 'Start time must be in the future';
    END IF;
    IF v_req.start_at > NOW() + (v_room.advance_booking_days || ' days')::interval THEN
        RAISE EXCEPTION 'This room can only be booked % days in advance', v_room.advance_booking_days;
    END IF;

    v_local_start := v_req.start_at AT TIME ZONE 'Asia/Dhaka';
    v_local_end := v_req.end_at AT TIME ZONE 'Asia/Dhaka';
    SELECT EXISTS (SELECT 1 FROM public.room_availability_rules WHERE room_id = v_req.room_id AND is_available = TRUE)
        INTO v_has_rules;
    IF v_has_rules THEN
        IF v_local_start::date <> v_local_end::date OR NOT EXISTS (
            SELECT 1 FROM public.room_availability_rules rule
            WHERE rule.room_id = v_req.room_id
              AND rule.is_available = TRUE
              AND rule.day_of_week = EXTRACT(DOW FROM v_local_start)::int
              AND rule.start_time <= v_local_start::time
              AND rule.end_time >= v_local_end::time
              AND (rule.effective_from IS NULL OR rule.effective_from <= v_local_start::date)
              AND (rule.effective_until IS NULL OR rule.effective_until >= v_local_start::date)
        ) THEN
            RAISE EXCEPTION 'The room is not open for booking during the selected time';
        END IF;
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.room_blocks
        WHERE room_id = v_req.room_id AND start_at < v_req.end_at AND end_at > v_req.start_at
    ) THEN
        RAISE EXCEPTION 'The room is blocked during the selected time';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.confirmed_bookings
        WHERE room_id = v_req.room_id AND status = 'confirmed'
          AND start_at < v_req.end_at + (v_room.buffer_after_minutes || ' minutes')::interval
          AND end_at > v_req.start_at - (v_room.buffer_before_minutes || ' minutes')::interval
    ) THEN
        RAISE EXCEPTION 'The room is already booked during the selected time';
    END IF;

    IF v_req.booking_mode = 'organization' THEN
        SELECT o.* INTO v_org FROM public.organizations o
        WHERE o.id = v_req.organization_id AND o.verification_status = 'verified';
        IF NOT FOUND THEN
            RAISE EXCEPTION 'ORGANIZATION_NOT_VERIFIED: This organization is not verified';
        END IF;
        SELECT m.* INTO v_membership FROM public.organization_memberships m
        WHERE m.organization_id = v_req.organization_id
          AND m.user_id = v_uid
          AND m.membership_status = 'active'
          AND m.can_apply_for_bookings = TRUE
          AND (m.valid_until IS NULL OR m.valid_until > NOW());
        IF NOT FOUND THEN
            RAISE EXCEPTION 'BOOKING_PERMISSION_REQUIRED: You are not authorized to book for this organization';
        END IF;
    END IF;

    SELECT * INTO v_unit FROM public.facility_units WHERE id = v_room.owner_unit_id;
    IF v_room.approval_workflow_id IS NOT NULL THEN
        SELECT * INTO v_workflow FROM public.approval_workflows WHERE id = v_room.approval_workflow_id;
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'step_order', s.step_order,
            'step_name', s.step_name,
            'approver_role_key', s.approver_role_key,
            'approver_scope_unit_id', s.approver_scope_unit_id,
            'required_approval_count', s.required_approval_count,
            'requires_payment_receipt', COALESCE(s.requires_payment_receipt, FALSE)
        ) ORDER BY s.step_order), '[]'::jsonb)
        INTO v_steps
        FROM public.approval_workflow_steps s
        WHERE s.workflow_id = v_room.approval_workflow_id AND s.is_active = TRUE;
    END IF;

    UPDATE public.booking_requests
    SET status = 'submitted',
        current_step_order = 1,
        submitted_at = NOW(),
        workflow_snapshot = jsonb_build_object(
            'workflow_id', v_workflow.id,
            'workflow_name', v_workflow.name,
            'workflow_version', v_workflow.version,
            'notify_security_on_approval', COALESCE(v_workflow.notify_security_on_approval, FALSE),
            'steps', v_steps
        ),
        room_owner_snapshot = jsonb_build_object('unit_id', v_unit.id, 'unit_name', v_unit.name, 'unit_type', v_unit.unit_type),
        organization_snapshot = CASE WHEN v_org.id IS NULL THEN NULL ELSE jsonb_build_object(
            'organization_id', v_org.id,
            'name', v_org.name,
            'slug', v_org.slug,
            'applicant_org_role', v_membership.organization_role
        ) END,
        updated_at = NOW()
    WHERE id = p_request_id;

    INSERT INTO public.approval_actions (booking_request_id, step_order, actor_id, action)
    VALUES (p_request_id, 1, v_uid, 'submitted');

    INSERT INTO public.notifications (recipient_user_id, channel, event_type, title, body, payload, idempotency_key)
    VALUES (
        v_uid, 'in_app', 'booking.submitted', 'Request submitted',
        v_req.request_code || ' for ' || v_room.name || ' is waiting for review.',
        jsonb_build_object('request_id', p_request_id),
        'booking.submitted:' || p_request_id::text || ':' || v_uid::text
    ) ON CONFLICT (idempotency_key) DO NOTHING;

    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, changes_after)
    VALUES (v_uid, 'booking.submit', 'booking_request', p_request_id, jsonb_build_object('status', 'submitted'));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Update decide_booking_request to handle bank receipt hold + Security Office auto-notification
CREATE OR REPLACE FUNCTION public.decide_booking_request(
    p_request_id UUID,
    p_decision TEXT,
    p_comment TEXT DEFAULT NULL,
    p_internal_note TEXT DEFAULT NULL
)
RETURNS TEXT AS $$
DECLARE
    v_uid UUID := public.current_app_user_id();
    v_req public.booking_requests;
    v_room public.rooms;
    v_workflow public.approval_workflows;
    v_step public.approval_workflow_steps;
    v_next_step INTEGER;
    v_required INTEGER := 1;
    v_approvals INTEGER;
    v_since TIMESTAMPTZ;
    v_new_status TEXT;
    v_needs_receipt BOOLEAN := FALSE;
    v_sec_user RECORD;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Please sign in';
    END IF;
    IF p_decision NOT IN ('approve', 'reject', 'return') THEN
        RAISE EXCEPTION 'Invalid decision';
    END IF;
    IF p_decision IN ('reject', 'return') AND COALESCE(TRIM(p_comment), '') = '' THEN
        RAISE EXCEPTION 'A reason is required';
    END IF;

    SELECT * INTO v_req FROM public.booking_requests WHERE id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Request not found';
    END IF;
    IF v_req.status NOT IN ('submitted', 'under_review') THEN
        RAISE EXCEPTION 'This request is no longer awaiting a decision';
    END IF;
    IF v_req.payment_status = 'pending_upload' THEN
        RAISE EXCEPTION 'Applicant must upload the bank deposit receipt before the next review step';
    END IF;
    IF NOT public.can_act_on_request(p_request_id) THEN
        RAISE EXCEPTION 'AUTHORITY_SCOPE_DENIED: You are not authorized to decide this request';
    END IF;

    SELECT * INTO v_room FROM public.rooms WHERE id = v_req.room_id FOR UPDATE;
    IF v_room.approval_workflow_id IS NOT NULL THEN
        SELECT * INTO v_workflow FROM public.approval_workflows WHERE id = v_room.approval_workflow_id;
        SELECT * INTO v_step FROM public.approval_workflow_steps
        WHERE workflow_id = v_room.approval_workflow_id
          AND step_order = v_req.current_step_order
          AND is_active = TRUE;
    END IF;

    IF v_step.id IS NOT NULL THEN
        v_required := GREATEST(v_step.required_approval_count, 1);
        IF p_decision = 'reject' AND v_step.can_reject = FALSE THEN
            RAISE EXCEPTION 'Rejection is not allowed at this step';
        END IF;
        IF p_decision = 'return' AND v_step.can_return_for_changes = FALSE THEN
            RAISE EXCEPTION 'Returning for changes is not allowed at this step';
        END IF;
    END IF;

    IF p_decision = 'reject' THEN
        INSERT INTO public.approval_actions (booking_request_id, step_order, actor_id, action, public_comment, internal_note)
        VALUES (p_request_id, v_req.current_step_order, v_uid, 'rejected', TRIM(p_comment), NULLIF(TRIM(COALESCE(p_internal_note, '')), ''));
        UPDATE public.booking_requests
        SET status = 'rejected', final_decided_at = NOW(), final_decided_by = v_uid,
            final_decision_note = TRIM(p_comment), updated_at = NOW()
        WHERE id = p_request_id;
        v_new_status := 'rejected';

    ELSIF p_decision = 'return' THEN
        INSERT INTO public.approval_actions (booking_request_id, step_order, actor_id, action, public_comment, internal_note)
        VALUES (p_request_id, v_req.current_step_order, v_uid, 'changes_requested', TRIM(p_comment), NULLIF(TRIM(COALESCE(p_internal_note, '')), ''));
        UPDATE public.booking_requests
        SET status = 'changes_requested', updated_at = NOW()
        WHERE id = p_request_id;
        v_new_status := 'changes_requested';

    ELSE
        SELECT COALESCE(MAX(created_at), '-infinity'::timestamptz) INTO v_since
        FROM public.approval_actions
        WHERE booking_request_id = p_request_id AND action IN ('submitted', 'resubmitted');

        IF EXISTS (
            SELECT 1 FROM public.approval_actions
            WHERE booking_request_id = p_request_id AND step_order = v_req.current_step_order
              AND actor_id = v_uid AND action = 'approved' AND created_at >= v_since
        ) THEN
            RAISE EXCEPTION 'You have already approved this step';
        END IF;

        INSERT INTO public.approval_actions (booking_request_id, step_order, actor_id, action, public_comment, internal_note)
        VALUES (p_request_id, v_req.current_step_order, v_uid, 'approved', NULLIF(TRIM(COALESCE(p_comment, '')), ''), NULLIF(TRIM(COALESCE(p_internal_note, '')), ''));

        SELECT COUNT(DISTINCT actor_id) INTO v_approvals
        FROM public.approval_actions
        WHERE booking_request_id = p_request_id AND step_order = v_req.current_step_order
          AND action = 'approved' AND created_at >= v_since;

        IF v_approvals < v_required THEN
            UPDATE public.booking_requests SET status = 'under_review', updated_at = NOW() WHERE id = p_request_id;
            v_new_status := 'under_review';
        ELSE
            SELECT MIN(step_order) INTO v_next_step
            FROM public.approval_workflow_steps
            WHERE workflow_id = v_room.approval_workflow_id AND is_active = TRUE
              AND step_order > v_req.current_step_order;

            IF v_next_step IS NOT NULL THEN
                v_needs_receipt := COALESCE(v_step.requires_payment_receipt, FALSE);
                UPDATE public.booking_requests
                SET status = 'under_review',
                    current_step_order = v_next_step,
                    payment_status = CASE WHEN v_needs_receipt THEN 'pending_upload' ELSE payment_status END,
                    updated_at = NOW()
                WHERE id = p_request_id;
                v_new_status := 'under_review';
            ELSE
                IF EXISTS (
                    SELECT 1 FROM public.room_blocks
                    WHERE room_id = v_req.room_id AND start_at < v_req.end_at AND end_at > v_req.start_at
                ) THEN
                    RAISE EXCEPTION 'ROOM_TIME_CONFLICT: The room is now blocked during this time';
                END IF;

                IF EXISTS (
                    SELECT 1 FROM public.confirmed_bookings
                    WHERE room_id = v_req.room_id AND status = 'confirmed'
                      AND start_at < v_req.end_at + (v_room.buffer_after_minutes || ' minutes')::interval
                      AND end_at > v_req.start_at - (v_room.buffer_before_minutes || ' minutes')::interval
                ) THEN
                    RAISE EXCEPTION 'ROOM_TIME_CONFLICT: Another booking was confirmed for this time first';
                END IF;

                BEGIN
                    INSERT INTO public.confirmed_bookings (room_id, booking_request_id, start_at, end_at, status)
                    VALUES (v_req.room_id, v_req.id, v_req.start_at, v_req.end_at, 'confirmed');
                EXCEPTION WHEN exclusion_violation THEN
                    RAISE EXCEPTION 'ROOM_TIME_CONFLICT: Another booking was confirmed for this time first';
                END;

                UPDATE public.booking_requests
                SET status = 'approved',
                    payment_status = CASE WHEN v_req.payment_status = 'submitted' THEN 'verified' ELSE v_req.payment_status END,
                    security_notified_at = CASE WHEN COALESCE(v_workflow.notify_security_on_approval, FALSE) THEN NOW() ELSE security_notified_at END,
                    final_decided_at = NOW(),
                    final_decided_by = v_uid,
                    final_decision_note = NULLIF(TRIM(COALESCE(p_comment, '')), ''),
                    updated_at = NOW()
                WHERE id = p_request_id;
                v_new_status := 'approved';

                -- Option B: Auto-notify RUET Security Office officers upon final approval
                IF COALESCE(v_workflow.notify_security_on_approval, FALSE) = TRUE THEN
                    FOR v_sec_user IN
                        SELECT DISTINCT ra.user_id
                        FROM public.role_assignments ra
                        JOIN public.facility_units fu ON fu.id = ra.scope_id
                        WHERE ra.scope_type = 'facility_unit'
                          AND ra.revoked_at IS NULL
                          AND ra.valid_from <= NOW()
                          AND (ra.valid_until IS NULL OR ra.valid_until > NOW())
                          AND (fu.id = 'c0000001-0000-0000-0000-000000000023'::uuid OR fu.name ILIKE '%Security Office%')
                    LOOP
                        INSERT INTO public.notifications (recipient_user_id, channel, event_type, title, body, payload)
                        VALUES (
                            v_sec_user.user_id,
                            'in_app',
                            'booking.security_clearance',
                            'Approved venue schedule — Security Office copy',
                            v_req.request_code || ' · ' || v_room.name || ' (' || v_req.event_title || ')',
                            jsonb_build_object('request_id', p_request_id)
                        );
                    END LOOP;
                END IF;
            END IF;
        END IF;
    END IF;

    INSERT INTO public.notifications (recipient_user_id, channel, event_type, title, body, payload)
    VALUES (
        v_req.applicant_user_id, 'in_app', 'booking.' || v_new_status,
        CASE
            WHEN v_new_status = 'approved' THEN 'Request approved'
            WHEN v_new_status = 'rejected' THEN 'Request rejected'
            WHEN v_new_status = 'changes_requested' THEN 'Changes requested'
            WHEN v_needs_receipt THEN 'DSW approved — Bank deposit receipt required'
            ELSE 'Request moved to the next step'
        END,
        CASE
            WHEN v_needs_receipt THEN v_req.request_code || ' — Deposit fee at the bank and upload your bank receipt on the request page.'
            ELSE v_req.request_code || ' - ' || v_req.event_title
        END,
        jsonb_build_object('request_id', p_request_id)
    );

    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, changes_before, changes_after)
    VALUES (v_uid, 'booking.' || p_decision, 'booking_request', p_request_id,
            jsonb_build_object('status', v_req.status), jsonb_build_object('status', v_new_status));

    RETURN v_new_status;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
