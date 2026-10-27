-- Migration: 20261027000002_profiles_and_roles.sql
-- Description: User profiles, institutional verification states, and role assignments

-- 1. User Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email_normalized TEXT NOT NULL UNIQUE,
    student_or_staff_id TEXT,
    user_category TEXT NOT NULL DEFAULT 'student' CHECK (user_category IN ('student', 'faculty', 'staff', 'other')),
    department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
    institutional_status TEXT NOT NULL DEFAULT 'unverified' CHECK (institutional_status IN ('unverified', 'pending', 'verified', 'rejected', 'suspended')),
    institutional_verified_at TIMESTAMPTZ,
    institutional_verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    avatar_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Role Assignments (Scoped RBAC)
CREATE TABLE IF NOT EXISTS public.role_assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role_key TEXT NOT NULL CHECK (role_key IN (
        'super_admin',
        'department_admin',
        'facility_admin',
        'approver',
        'organization_admin',
        'booking_representative',
        'auditor'
    )),
    scope_type TEXT NOT NULL DEFAULT 'global' CHECK (scope_type IN ('global', 'department', 'facility_unit', 'organization')),
    scope_id UUID,
    granted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    valid_until TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_profiles_email_normalized ON public.profiles(email_normalized);
CREATE INDEX IF NOT EXISTS idx_profiles_institutional_status ON public.profiles(institutional_status);
CREATE INDEX IF NOT EXISTS idx_profiles_department_id ON public.profiles(department_id);
CREATE INDEX IF NOT EXISTS idx_role_assignments_user_id ON public.role_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_role_assignments_lookup ON public.role_assignments(role_key, scope_type, scope_id) WHERE revoked_at IS NULL;

-- Trigger Function: Idempotent profile creation on auth.users sign-up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (
        id,
        full_name,
        email_normalized,
        user_category,
        institutional_status,
        created_at,
        updated_at
    )
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', SPLIT_PART(NEW.email, '@', 1)),
        LOWER(TRIM(NEW.email)),
        COALESCE(NEW.raw_user_meta_data->>'user_category', 'student'),
        'unverified',
        NOW(),
        NOW()
    )
    ON CONFLICT (id) DO UPDATE
    SET
        email_normalized = EXCLUDED.email_normalized,
        updated_at = NOW();

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger registration
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
