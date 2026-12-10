-- Migration: 20261027000011_governance_separation_of_duties.sql
-- Description: Enforces RUET separation of duties:
--   - Super Admins manage the platform and do NOT approve booking requests directly.
--   - Central administration rooms route to DSW Office Admin (facility_admin) instead of super_admin.
--   - Departmental rooms route strictly to their Department Admin; multi-stage central venues route to DSW -> In-Charge Teacher -> Security Office notice.

-- 1. Route Central Administration Review workflow to DSW Office Admin (c0000001-...0001)
UPDATE public.approval_workflow_steps
SET step_name = 'DSW / Central Facility Review',
    approver_role_key = 'facility_admin',
    approver_scope_unit_id = 'c0000001-0000-0000-0000-000000000001'::uuid
WHERE workflow_id = 'd0000001-0000-0000-0000-000000000002'::uuid
  AND step_order = 1;

-- 2. Strict booking approval check: Super Admins do NOT approve bookings unless explicitly holding the scoped unit role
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
        RETURN EXISTS (
            SELECT 1 FROM public.role_assignments ra
            WHERE ra.user_id = v_uid
              AND ra.role_key IN ('department_admin', 'facility_admin', 'approver')
              AND ra.scope_type = 'facility_unit'
              AND ra.scope_id = v_room.owner_unit_id
              AND ra.revoked_at IS NULL
              AND ra.valid_from <= NOW()
              AND (ra.valid_until IS NULL OR ra.valid_until > NOW())
        );
    END IF;

    IF v_step.approver_role_key = 'super_admin' THEN
        RETURN FALSE;
    END IF;

    v_scope := COALESCE(v_step.approver_scope_unit_id, v_room.owner_unit_id);

    RETURN EXISTS (
        SELECT 1 FROM public.role_assignments ra
        WHERE ra.user_id = v_uid
          AND ra.role_key = v_step.approver_role_key
          AND ra.scope_type = 'facility_unit'
          AND ra.scope_id = v_scope
          AND ra.revoked_at IS NULL
          AND ra.valid_from <= NOW()
          AND (ra.valid_until IS NULL OR ra.valid_until > NOW())
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;
