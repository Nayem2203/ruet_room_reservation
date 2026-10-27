-- Migration: 20261027000003_organizations_and_memberships.sql
-- Description: Organizations, evidence documents, memberships, and review audits

-- 1. Organizations
CREATE TABLE IF NOT EXISTS public.organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    organization_type TEXT NOT NULL CHECK (organization_type IN (
        'department_club',
        'central_club',
        'university_society',
        'student_team',
        'department_unit',
        'other'
    )),
    department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
    description TEXT,
    official_contact_email TEXT,
    website_url TEXT,
    verification_status TEXT NOT NULL DEFAULT 'draft' CHECK (verification_status IN (
        'draft',
        'submitted',
        'under_review',
        'changes_requested',
        'verified',
        'rejected',
        'suspended'
    )),
    verification_authority_unit_id UUID REFERENCES public.facility_units(id) ON DELETE SET NULL,
    submitted_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    verification_notes_internal TEXT,
    rejection_reason TEXT,
    current_committee_valid_from TIMESTAMPTZ,
    current_committee_valid_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Organization Verification Documents (Private Evidence)
CREATE TABLE IF NOT EXISTS public.organization_verification_documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    document_type TEXT NOT NULL CHECK (document_type IN (
        'recognition_letter',
        'committee_list',
        'advisor_endorsement',
        'authorization_letter',
        'other'
    )),
    storage_path TEXT NOT NULL,
    original_filename TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes BIGINT NOT NULL,
    review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'accepted', 'rejected')),
    reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    review_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Organization Memberships
CREATE TABLE IF NOT EXISTS public.organization_memberships (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    membership_status TEXT NOT NULL DEFAULT 'requested' CHECK (membership_status IN (
        'requested',
        'active',
        'declined',
        'revoked',
        'expired'
    )),
    organization_role TEXT NOT NULL DEFAULT 'member' CHECK (organization_role IN (
        'member',
        'president',
        'general_secretary',
        'advisor',
        'booking_representative',
        'organization_admin',
        'other'
    )),
    can_apply_for_bookings BOOLEAN NOT NULL DEFAULT FALSE,
    valid_from TIMESTAMPTZ,
    valid_until TIMESTAMPTZ,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    decided_at TIMESTAMPTZ,
    decided_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    evidence_document_id UUID REFERENCES public.organization_verification_documents(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Organization Registration Review Events
CREATE TABLE IF NOT EXISTS public.organization_registration_reviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    action TEXT NOT NULL CHECK (action IN (
        'submitted',
        'assigned',
        'under_review',
        'changes_requested',
        'verified',
        'rejected',
        'suspended',
        'reinstated'
    )),
    public_note TEXT,
    internal_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes & Unique Constraints
CREATE INDEX IF NOT EXISTS idx_organizations_verification_status ON public.organizations(verification_status);
CREATE INDEX IF NOT EXISTS idx_organizations_department_id ON public.organizations(department_id);
CREATE INDEX IF NOT EXISTS idx_organizations_authority_unit_id ON public.organizations(verification_authority_unit_id);
CREATE INDEX IF NOT EXISTS idx_org_docs_org_id ON public.organization_verification_documents(organization_id);
CREATE INDEX IF NOT EXISTS idx_org_memberships_user_id ON public.organization_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_org_memberships_org_id ON public.organization_memberships(organization_id);

-- Enforce exactly one active membership per user per organization
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_org_membership 
    ON public.organization_memberships(organization_id, user_id) 
    WHERE membership_status = 'active';
