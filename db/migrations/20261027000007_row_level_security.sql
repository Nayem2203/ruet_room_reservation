-- Migration: 20261027000007_row_level_security.sql
-- Description: Complete pure PostgreSQL Row Level Security (RLS) policies and security functions

-- 1. Security Helper Functions using current_app_user_id()
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN AS $$
DECLARE
    v_uid UUID := public.current_app_user_id();
BEGIN
    IF v_uid IS NULL THEN
        RETURN FALSE;
    END IF;
    RETURN EXISTS (
        SELECT 1 FROM public.role_assignments
        WHERE user_id = v_uid
          AND role_key = 'super_admin'
          AND revoked_at IS NULL
          AND (valid_until IS NULL OR valid_until > NOW())
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.has_scoped_role(p_role TEXT, p_scope_type TEXT, p_scope_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_uid UUID := public.current_app_user_id();
BEGIN
    IF v_uid IS NULL THEN
        RETURN FALSE;
    END IF;
    IF public.is_super_admin() THEN
        RETURN TRUE;
    END IF;
    RETURN EXISTS (
        SELECT 1 FROM public.role_assignments
        WHERE user_id = v_uid
          AND role_key = p_role
          AND scope_type = p_scope_type
          AND (scope_id IS NULL OR scope_id = p_scope_id)
          AND revoked_at IS NULL
          AND (valid_until IS NULL OR valid_until > NOW())
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 2. Enable RLS on all domain tables
ALTER TABLE public.faculties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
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

-- 3. Public Directory Policies
DROP POLICY IF EXISTS "Public can view active faculties" ON public.faculties;
CREATE POLICY "Public can view active faculties" ON public.faculties
    FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Admins can manage academic units" ON public.faculties;
CREATE POLICY "Admins can manage academic units" ON public.faculties
    FOR ALL USING (public.is_super_admin());

DROP POLICY IF EXISTS "Public can view active departments" ON public.departments;
CREATE POLICY "Public can view active departments" ON public.departments
    FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Admins can manage departments" ON public.departments;
CREATE POLICY "Admins can manage departments" ON public.departments
    FOR ALL USING (public.is_super_admin());

DROP POLICY IF EXISTS "Public can view active facility units" ON public.facility_units;
CREATE POLICY "Public can view active facility units" ON public.facility_units
    FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Admins can manage facility units" ON public.facility_units;
CREATE POLICY "Admins can manage facility units" ON public.facility_units
    FOR ALL USING (public.is_super_admin());

DROP POLICY IF EXISTS "Super admins can manage app settings" ON public.app_settings;
CREATE POLICY "Super admins can manage app settings" ON public.app_settings
    FOR ALL USING (public.is_super_admin());

DROP POLICY IF EXISTS "Public can view active facility catalog" ON public.facility_catalog;
CREATE POLICY "Public can view active facility catalog" ON public.facility_catalog
    FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Admins can manage facility catalog" ON public.facility_catalog;
CREATE POLICY "Admins can manage facility catalog" ON public.facility_catalog
    FOR ALL USING (public.is_super_admin());

-- 4. Profiles & Role Assignments Policies
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles
    FOR SELECT USING (public.current_app_user_id() = id OR public.is_super_admin());

DROP POLICY IF EXISTS "Users can update own profile basic fields" ON public.profiles;
CREATE POLICY "Users can update own profile basic fields" ON public.profiles
    FOR UPDATE USING (public.current_app_user_id() = id)
    WITH CHECK (public.current_app_user_id() = id);

DROP POLICY IF EXISTS "Users can view own roles" ON public.role_assignments;
CREATE POLICY "Users can view own roles" ON public.role_assignments
    FOR SELECT USING (public.current_app_user_id() = user_id OR public.is_super_admin());

DROP POLICY IF EXISTS "Super admins can manage roles" ON public.role_assignments;
CREATE POLICY "Super admins can manage roles" ON public.role_assignments
    FOR ALL USING (public.is_super_admin());

-- 5. Rooms, Facilities, Schedules & Blocks Policies
DROP POLICY IF EXISTS "Public can view active public rooms" ON public.rooms;
CREATE POLICY "Public can view active public rooms" ON public.rooms
    FOR SELECT USING (is_active = TRUE AND visibility = 'public');

DROP POLICY IF EXISTS "Authenticated users can view authenticated rooms" ON public.rooms;
CREATE POLICY "Authenticated users can view authenticated rooms" ON public.rooms
    FOR SELECT USING (
        public.current_app_user_id() IS NOT NULL
        AND is_active = TRUE
        AND visibility IN ('public', 'authenticated')
    );

DROP POLICY IF EXISTS "Department and facility admins can manage rooms" ON public.rooms;
CREATE POLICY "Department and facility admins can manage rooms" ON public.rooms
    FOR ALL USING (
        public.is_super_admin() OR
        public.has_scoped_role('department_admin', 'facility_unit', owner_unit_id) OR
        public.has_scoped_role('facility_admin', 'facility_unit', owner_unit_id)
    );

DROP POLICY IF EXISTS "Public can view room facilities" ON public.room_facilities;
CREATE POLICY "Public can view room facilities" ON public.room_facilities
    FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admins can manage room facilities" ON public.room_facilities;
CREATE POLICY "Admins can manage room facilities" ON public.room_facilities
    FOR ALL USING (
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

DROP POLICY IF EXISTS "Public can view availability rules" ON public.room_availability_rules;
CREATE POLICY "Public can view availability rules" ON public.room_availability_rules
    FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Public can view room blocks" ON public.room_blocks;
CREATE POLICY "Public can view room blocks" ON public.room_blocks
    FOR SELECT USING (TRUE);

-- 6. Organizations & Memberships Policies
DROP POLICY IF EXISTS "Public can view verified organizations" ON public.organizations;
CREATE POLICY "Public can view verified organizations" ON public.organizations
    FOR SELECT USING (verification_status = 'verified');

DROP POLICY IF EXISTS "Applicants can view own submitted organizations" ON public.organizations;
CREATE POLICY "Applicants can view own submitted organizations" ON public.organizations
    FOR SELECT USING (submitted_by = public.current_app_user_id());

DROP POLICY IF EXISTS "Authenticated users can submit organizations" ON public.organizations;
CREATE POLICY "Authenticated users can submit organizations" ON public.organizations
    FOR INSERT WITH CHECK (submitted_by = public.current_app_user_id());

DROP POLICY IF EXISTS "Reviewers can manage organizations within authority" ON public.organizations;
CREATE POLICY "Reviewers can manage organizations within authority" ON public.organizations
    FOR ALL USING (
        public.is_super_admin() OR
        public.has_scoped_role('approver', 'facility_unit', verification_authority_unit_id) OR
        public.has_scoped_role('facility_admin', 'facility_unit', verification_authority_unit_id) OR
        public.has_scoped_role('department_admin', 'facility_unit', verification_authority_unit_id)
    );

DROP POLICY IF EXISTS "Private document access for uploader and reviewers" ON public.organization_verification_documents;
CREATE POLICY "Private document access for uploader and reviewers" ON public.organization_verification_documents
    FOR SELECT USING (
        uploaded_by = public.current_app_user_id() OR
        public.is_super_admin() OR
        EXISTS (
            SELECT 1 FROM public.organizations o
            WHERE o.id = organization_verification_documents.organization_id
              AND (
                  public.has_scoped_role('approver', 'facility_unit', o.verification_authority_unit_id) OR
                  public.has_scoped_role('facility_admin', 'facility_unit', o.verification_authority_unit_id) OR
                  public.has_scoped_role('department_admin', 'facility_unit', o.verification_authority_unit_id)
              )
        )
    );

DROP POLICY IF EXISTS "Uploader can insert verification documents" ON public.organization_verification_documents;
CREATE POLICY "Uploader can insert verification documents" ON public.organization_verification_documents
    FOR INSERT WITH CHECK (uploaded_by = public.current_app_user_id());

DROP POLICY IF EXISTS "Users can view own memberships" ON public.organization_memberships;
CREATE POLICY "Users can view own memberships" ON public.organization_memberships
    FOR SELECT USING (user_id = public.current_app_user_id() OR public.is_super_admin());

DROP POLICY IF EXISTS "Users can request membership" ON public.organization_memberships;
CREATE POLICY "Users can request membership" ON public.organization_memberships
    FOR INSERT WITH CHECK (user_id = public.current_app_user_id() AND membership_status = 'requested');

DROP POLICY IF EXISTS "Organization admins can manage members" ON public.organization_memberships;
CREATE POLICY "Organization admins can manage members" ON public.organization_memberships
    FOR ALL USING (
        public.is_super_admin() OR
        public.has_scoped_role('organization_admin', 'organization', organization_id)
    );

DROP POLICY IF EXISTS "Reviewers and applicants can view org reviews" ON public.organization_registration_reviews;
CREATE POLICY "Reviewers and applicants can view org reviews" ON public.organization_registration_reviews
    FOR SELECT USING (
        public.is_super_admin() OR
        EXISTS (
            SELECT 1 FROM public.organizations o
            WHERE o.id = organization_registration_reviews.organization_id
              AND o.submitted_by = public.current_app_user_id()
        )
    );

-- 7. Booking Requests, Documents, Notifications, Audit Policies
DROP POLICY IF EXISTS "Applicants can view own requests" ON public.booking_requests;
CREATE POLICY "Applicants can view own requests" ON public.booking_requests
    FOR SELECT USING (applicant_user_id = public.current_app_user_id());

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
                  public.has_scoped_role('approver', 'facility_unit', r.owner_unit_id)
              )
        )
    );

DROP POLICY IF EXISTS "Public can view confirmed bookings for schedule display" ON public.confirmed_bookings;
CREATE POLICY "Public can view confirmed bookings for schedule display" ON public.confirmed_bookings
    FOR SELECT USING (status = 'confirmed');

DROP POLICY IF EXISTS "Authorized users can view application templates" ON public.application_templates;
CREATE POLICY "Authorized users can view application templates" ON public.application_templates
    FOR SELECT USING (is_active = TRUE OR public.is_super_admin());

DROP POLICY IF EXISTS "Admins can manage application templates" ON public.application_templates;
CREATE POLICY "Admins can manage application templates" ON public.application_templates
    FOR ALL USING (
        public.is_super_admin() OR
        public.has_scoped_role('department_admin', 'facility_unit', owner_unit_id) OR
        public.has_scoped_role('facility_admin', 'facility_unit', owner_unit_id)
    );

DROP POLICY IF EXISTS "Authorized users can view application documents" ON public.application_documents;
CREATE POLICY "Authorized users can view application documents" ON public.application_documents
    FOR SELECT USING (
        public.is_super_admin() OR
        EXISTS (
            SELECT 1 FROM public.booking_requests br
            JOIN public.rooms r ON r.id = br.room_id
            WHERE br.id = application_documents.booking_request_id
              AND (
                  br.applicant_user_id = public.current_app_user_id() OR
                  public.has_scoped_role('department_admin', 'facility_unit', r.owner_unit_id) OR
                  public.has_scoped_role('facility_admin', 'facility_unit', r.owner_unit_id) OR
                  public.has_scoped_role('approver', 'facility_unit', r.owner_unit_id)
              )
        )
    );

DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
CREATE POLICY "Users can view own notifications" ON public.notifications
    FOR ALL USING (recipient_user_id = public.current_app_user_id() OR public.is_super_admin());

DROP POLICY IF EXISTS "Auditors and Super Admins can view audit logs" ON public.audit_logs;
CREATE POLICY "Auditors and Super Admins can view audit logs" ON public.audit_logs
    FOR SELECT USING (
        public.is_super_admin() OR
        public.has_scoped_role('auditor', 'global', NULL)
    );
