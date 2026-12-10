-- Migration: 20261027000002_profiles_and_roles.sql
-- Description: Standalone PostgreSQL authentication tables, user profiles, institutional verification, and scoped role assignments

-- 1. Standalone Authentication Users
CREATE TABLE IF NOT EXISTS public.auth_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    raw_user_meta_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    email_verified_at TIMESTAMPTZ,
    email_verification_token_hash TEXT,
    email_verification_expires_at TIMESTAMPTZ,
    password_reset_token_hash TEXT,
    password_reset_expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Database-backed HttpOnly Cookie Sessions
CREATE TABLE IF NOT EXISTS public.user_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.auth_users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    ip_address TEXT,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Session Context Helper for PostgreSQL RLS and Stored Functions
CREATE OR REPLACE FUNCTION public.current_app_user_id()
RETURNS UUID AS $$
BEGIN
    RETURN NULLIF(current_setting('app.current_user_id', true), '')::uuid;
EXCEPTION WHEN invalid_text_representation THEN
    RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

-- 4. User Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES public.auth_users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email_normalized TEXT NOT NULL UNIQUE,
    student_or_staff_id TEXT,
    user_category TEXT NOT NULL DEFAULT 'student' CHECK (user_category IN ('student', 'faculty', 'staff', 'other')),
    department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
    institutional_status TEXT NOT NULL DEFAULT 'unverified' CHECK (institutional_status IN ('unverified', 'pending', 'verified', 'rejected', 'suspended')),
    institutional_verified_at TIMESTAMPTZ,
    institutional_verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    institutional_review_note TEXT,
    avatar_path TEXT,
    notify_in_app BOOLEAN NOT NULL DEFAULT TRUE,
    notify_email BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Role Assignments (Scoped RBAC)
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
CREATE INDEX IF NOT EXISTS idx_auth_users_email ON public.auth_users(email);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON public.user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON public.user_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_profiles_email_normalized ON public.profiles(email_normalized);
CREATE INDEX IF NOT EXISTS idx_profiles_institutional_status ON public.profiles(institutional_status);
CREATE INDEX IF NOT EXISTS idx_profiles_department_id ON public.profiles(department_id);
CREATE INDEX IF NOT EXISTS idx_role_assignments_user_id ON public.role_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_role_assignments_lookup ON public.role_assignments(role_key, scope_type, scope_id) WHERE revoked_at IS NULL;

-- Trigger Function: Idempotent profile creation on auth_users sign-up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    v_dept_id UUID;
BEGIN
    BEGIN
        v_dept_id := NULLIF(NEW.raw_user_meta_data->>'department_id', '')::uuid;
    EXCEPTION WHEN invalid_text_representation THEN
        v_dept_id := NULL;
    END;

    INSERT INTO public.profiles (
        id,
        full_name,
        email_normalized,
        student_or_staff_id,
        user_category,
        department_id,
        institutional_status,
        created_at,
        updated_at
    )
    VALUES (
        NEW.id,
        COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), SPLIT_PART(NEW.email, '@', 1)),
        LOWER(TRIM(NEW.email)),
        NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'student_or_staff_id', '')), ''),
        COALESCE(NULLIF(NEW.raw_user_meta_data->>'user_category', ''), 'student'),
        v_dept_id,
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

-- Trigger registration on public.auth_users
DROP TRIGGER IF EXISTS on_auth_user_created ON public.auth_users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON public.auth_users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
