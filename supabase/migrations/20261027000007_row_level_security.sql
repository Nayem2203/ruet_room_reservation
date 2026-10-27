-- Migration: 20261027000007_row_level_security.sql
-- Description: Complete Row Level Security (RLS) policies and security functions

-- 1. Security Helper Functions
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.role_assignments
        WHERE user_id = auth.uid()
          AND role_key = 'super_admin'
          AND revoked_at IS NULL
          AND (valid_until IS NULL OR valid_until > NOW())
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.has_scoped_role(p_role TEXT, p_scope_type TEXT, p_scope_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    IF public.is_super_admin() THEN
        RETURN TRUE;
    END IF;
    RETURN EXISTS (
        SELECT 1 FROM public.role_assignments
        WHERE user_id = auth.uid()
          AND role_key = p_role
          AND scope_type = p_scope_type
          AND (scope_id IS NULL OR scope_id = p_scope_id)
          AND revoked_at IS NULL
          AND (valid_until IS NULL OR valid_until > NOW())
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 2. Enable RLS on all exposed tables
ALTER TABLE public.faculties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_verification_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_registration_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_availability_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_workflow_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.confirmed_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 3. Public Directory Policies (faculties, departments, facility_units, facility_catalog)
CREATE POLICY "Public can view active faculties" ON public.faculties
    FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Public can view active departments" ON public.departments
    FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Public can view active facility units" ON public.facility_units
    FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Public can view active facility catalog" ON public.facility_catalog
    FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Admins can manage academic units" ON public.faculties
    FOR ALL USING (public.is_super_admin());

CREATE POLICY "Admins can manage departments" ON public.departments
    FOR ALL USING (public.is_super_admin());

CREATE POLICY "Admins can manage facility units" ON public.facility_units
    FOR ALL USING (public.is_super_admin());

CREATE POLICY "Admins can manage facility catalog" ON public.facility_catalog
    FOR ALL USING (public.is_super_admin());

-- 4. Profiles Policies
CREATE POLICY "Users can view own profile" ON public.profiles
    FOR SELECT USING (auth.uid() = id OR public.is_super_admin());

CREATE POLICY "Users can update own profile basic fields" ON public.profiles
    FOR UPDATE USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- 5. Role Assignments Policies
CREATE POLICY "Users can view own roles" ON public.role_assignments
    FOR SELECT USING (auth.uid() = user_id OR public.is_super_admin());

CREATE POLICY "Super admins can manage roles" ON public.role_assignments
    FOR ALL USING (public.is_super_admin());

-- 6. Rooms & Facilities Policies
CREATE POLICY "Public can view active public rooms" ON public.rooms
    FOR SELECT USING (is_active = TRUE AND visibility = 'public');

CREATE POLICY "Authenticated users can view authenticated rooms" ON public.rooms
    FOR SELECT TO authenticated USING (is_active = TRUE AND visibility IN ('public', 'authenticated'));

CREATE POLICY "Department and facility admins can manage rooms" ON public.rooms
    FOR ALL TO authenticated USING (
        public.is_super_admin() OR
        public.has_scoped_role('department_admin', 'facility_unit', owner_unit_id) OR
        public.has_scoped_role('facility_admin', 'facility_unit', owner_unit_id)
    );

CREATE POLICY "Public can view room facilities" ON public.room_facilities
    FOR SELECT USING (TRUE);

CREATE POLICY "Admins can manage room facilities" ON public.room_facilities
    FOR ALL TO authenticated USING (
        public.is_super_admin() OR
        EXISTS (
            SELECT 1 FROM public.rooms r 
            WHERE r.id = room_facilities.room_id 
              AND (
                  public.has_scoped_role('department_admin', 'facility_unit', r.owner_unit_id) OR
                  public.has_scoped_role('facility_admin', 'facility_unit', r.owner_unit_id)
              )
        )
    );

CREATE POLICY "Public can view availability rules" ON public.room_availability_rules
    FOR SELECT USING (TRUE);

CREATE POLICY "Public can view room blocks" ON public.room_blocks
    FOR SELECT USING (TRUE);

-- 7. Organizations & Memberships Policies
CREATE POLICY "Public can view verified organizations" ON public.organizations
    FOR SELECT USING (verification_status = 'verified');

CREATE POLICY "Applicants can view own submitted organizations" ON public.organizations
    FOR SELECT TO authenticated USING (submitted_by = auth.uid());

CREATE POLICY "Authenticated users can submit organizations" ON public.organizations
    FOR INSERT TO authenticated WITH CHECK (submitted_by = auth.uid());

CREATE POLICY "Reviewers can manage organizations within authority" ON public.organizations
    FOR ALL TO authenticated USING (
        public.is_super_admin() OR
        public.has_scoped_role('approver', 'facility_unit', verification_authority_unit_id)
    );

CREATE POLICY "Private document access for uploader and reviewers" ON public.organization_verification_documents
    FOR SELECT TO authenticated USING (
        uploaded_by = auth.uid() OR
        public.is_super_admin() OR
        EXISTS (
            SELECT 1 FROM public.organizations o 
            WHERE o.id = organization_verification_documents.organization_id 
              AND public.has_scoped_role('approver', 'facility_unit', o.verification_authority_unit_id)
        )
    );

CREATE POLICY "Uploader can insert verification documents" ON public.organization_verification_documents
    FOR INSERT TO authenticated WITH CHECK (uploaded_by = auth.uid());

CREATE POLICY "Users can view own memberships" ON public.organization_memberships
    FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "Users can request membership" ON public.organization_memberships
    FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND membership_status = 'requested');

CREATE POLICY "Organization admins can manage members" ON public.organization_memberships
    FOR ALL TO authenticated USING (
        public.is_super_admin() OR
        public.has_scoped_role('organization_admin', 'organization', organization_id)
    );

-- 8. Booking Requests & Confirmed Bookings Policies
CREATE POLICY "Applicants can view own requests" ON public.booking_requests
    FOR SELECT TO authenticated USING (applicant_user_id = auth.uid());

CREATE POLICY "Applicants can create draft or submitted requests" ON public.booking_requests
    FOR INSERT TO authenticated WITH CHECK (
        applicant_user_id = auth.uid() AND
        status IN ('draft', 'submitted')
    );

CREATE POLICY "Applicants can update draft requests" ON public.booking_requests
    FOR UPDATE TO authenticated USING (
        applicant_user_id = auth.uid() AND status IN ('draft', 'changes_requested')
    );

CREATE POLICY "Approvers can view routed booking requests" ON public.booking_requests
    FOR SELECT TO authenticated USING (
        public.is_super_admin() OR
        EXISTS (
            SELECT 1 FROM public.rooms r
            WHERE r.id = booking_requests.room_id
              AND (
                  public.has_scoped_role('department_admin', 'facility_unit', r.owner_unit_id) OR
                  public.has_scoped_role('facility_admin', 'facility_unit', r.owner_unit_id) OR
                  public.has_scoped_role('approver', 'facility_unit', r.owner_unit_id)
              )
        )
    );

CREATE POLICY "Public can view confirmed bookings for schedule display" ON public.confirmed_bookings
    FOR SELECT USING (status = 'confirmed');

CREATE POLICY "Users can view own notifications" ON public.notifications
    FOR ALL TO authenticated USING (recipient_user_id = auth.uid());

CREATE POLICY "Auditors and Super Admins can view audit logs" ON public.audit_logs
    FOR SELECT TO authenticated USING (
        public.is_super_admin() OR
        public.has_scoped_role('auditor', 'global', NULL)
    );
