-- Migration: 20261027000005_workflows_and_bookings.sql
-- Description: Approval workflows, formal templates, booking requests, actions, and concurrency-safe confirmed bookings

-- 1. Approval Workflows
CREATE TABLE IF NOT EXISTS public.approval_workflows (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    owner_unit_id UUID NOT NULL REFERENCES public.facility_units(id) ON DELETE RESTRICT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add foreign key constraint to rooms table
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_rooms_approval_workflow'
    ) THEN
        ALTER TABLE public.rooms
            ADD CONSTRAINT fk_rooms_approval_workflow
            FOREIGN KEY (approval_workflow_id)
            REFERENCES public.approval_workflows(id)
            ON DELETE SET NULL;
    END IF;
END $$;

-- 2. Approval Workflow Steps
CREATE TABLE IF NOT EXISTS public.approval_workflow_steps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workflow_id UUID NOT NULL REFERENCES public.approval_workflows(id) ON DELETE CASCADE,
    step_order INTEGER NOT NULL,
    step_name TEXT NOT NULL,
    approver_role_key TEXT NOT NULL CHECK (approver_role_key IN (
        'department_admin',
        'facility_admin',
        'approver',
        'super_admin'
    )),
    approver_scope_unit_id UUID REFERENCES public.facility_units(id) ON DELETE SET NULL,
    required_approval_count INTEGER NOT NULL DEFAULT 1,
    can_return_for_changes BOOLEAN NOT NULL DEFAULT TRUE,
    can_reject BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_workflow_step UNIQUE (workflow_id, step_order)
);

-- 3. Application Templates (Official university forms)
CREATE TABLE IF NOT EXISTS public.application_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    owner_unit_id UUID NOT NULL REFERENCES public.facility_units(id) ON DELETE RESTRICT,
    workflow_id UUID REFERENCES public.approval_workflows(id) ON DELETE SET NULL,
    version INTEGER NOT NULL DEFAULT 1,
    template_storage_path TEXT NOT NULL DEFAULT 'builtin://ruet-standard',
    mime_type TEXT NOT NULL DEFAULT 'application/pdf',
    recipient_title TEXT NOT NULL DEFAULT 'Director of Students Welfare (DSW) / Head of Facility Unit',
    header_text TEXT NOT NULL DEFAULT 'Rajshahi University of Engineering & Technology (RUET)',
    body_template TEXT,
    footer_text TEXT NOT NULL DEFAULT 'Submitted electronically via RUET Room Reservation Portal. Provisional application only — not valid as approval.',
    field_mapping JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    effective_until TIMESTAMPTZ,
    uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Booking Requests
CREATE TABLE IF NOT EXISTS public.booking_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    request_code TEXT NOT NULL UNIQUE,
    applicant_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    booking_mode TEXT NOT NULL CHECK (booking_mode IN ('individual', 'organization')),
    organization_id UUID REFERENCES public.organizations(id) ON DELETE RESTRICT,
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
    event_title TEXT NOT NULL,
    purpose TEXT NOT NULL,
    expected_attendees INTEGER NOT NULL CHECK (expected_attendees > 0),
    start_at TIMESTAMPTZ NOT NULL,
    end_at TIMESTAMPTZ NOT NULL,
    setup_notes TEXT,
    requested_facilities JSONB NOT NULL DEFAULT '[]'::jsonb,
    rules_accepted BOOLEAN NOT NULL DEFAULT FALSE,
    applicant_contact_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    workflow_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    room_owner_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    organization_snapshot JSONB,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN (
        'draft',
        'submitted',
        'under_review',
        'changes_requested',
        'approved',
        'rejected',
        'cancelled',
        'completed'
    )),
    current_step_order INTEGER NOT NULL DEFAULT 1,
    submitted_at TIMESTAMPTZ,
    final_decided_at TIMESTAMPTZ,
    final_decided_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    final_decision_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_booking_time CHECK (end_at > start_at),
    CONSTRAINT chk_booking_mode_org CHECK (
        (booking_mode = 'individual' AND organization_id IS NULL) OR
        (booking_mode = 'organization' AND organization_id IS NOT NULL)
    )
);

-- 5. Approval Actions & Status Transition History
CREATE TABLE IF NOT EXISTS public.approval_actions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_request_id UUID NOT NULL REFERENCES public.booking_requests(id) ON DELETE CASCADE,
    step_order INTEGER NOT NULL,
    actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    action TEXT NOT NULL CHECK (action IN (
        'submitted',
        'approved',
        'rejected',
        'changes_requested',
        'resubmitted',
        'cancelled'
    )),
    public_comment TEXT,
    internal_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Confirmed Bookings (Protected against double-booking with GiST exclusion constraint)
CREATE TABLE IF NOT EXISTS public.confirmed_bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    booking_request_id UUID NOT NULL UNIQUE REFERENCES public.booking_requests(id) ON DELETE RESTRICT,
    start_at TIMESTAMPTZ NOT NULL,
    end_at TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_confirmed_time CHECK (end_at > start_at)
);

-- Concurrency Protection: PostgreSQL Exclusion Constraint using GiST
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'no_overlapping_confirmed_bookings'
    ) THEN
        ALTER TABLE public.confirmed_bookings
            ADD CONSTRAINT no_overlapping_confirmed_bookings
            EXCLUDE USING gist (
                room_id WITH =,
                tstzrange(start_at, end_at, '[)') WITH &&
            )
            WHERE (status = 'confirmed');
    END IF;
END $$;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_booking_requests_applicant ON public.booking_requests(applicant_user_id);
CREATE INDEX IF NOT EXISTS idx_booking_requests_room ON public.booking_requests(room_id);
CREATE INDEX IF NOT EXISTS idx_booking_requests_org ON public.booking_requests(organization_id);
CREATE INDEX IF NOT EXISTS idx_booking_requests_status ON public.booking_requests(status);
CREATE INDEX IF NOT EXISTS idx_booking_requests_room_time ON public.booking_requests(room_id, start_at, end_at);
CREATE INDEX IF NOT EXISTS idx_approval_actions_request ON public.approval_actions(booking_request_id);
CREATE INDEX IF NOT EXISTS idx_confirmed_bookings_room_time ON public.confirmed_bookings(room_id, start_at, end_at);
