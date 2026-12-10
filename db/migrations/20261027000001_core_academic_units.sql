-- Migration: 20261027000001_core_academic_units.sql
-- Description: Core academic/administrative organizational units and system settings

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- 1. Faculties
CREATE TABLE IF NOT EXISTS public.faculties (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Departments
CREATE TABLE IF NOT EXISTS public.departments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    faculty_id UUID NOT NULL REFERENCES public.faculties(id) ON DELETE RESTRICT,
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    official_website_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    needs_admin_review BOOLEAN NOT NULL DEFAULT TRUE,
    source_url TEXT,
    source_checked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Facility Units (Departmental or Central management units that own rooms)
CREATE TABLE IF NOT EXISTS public.facility_units (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    unit_type TEXT NOT NULL CHECK (unit_type IN ('department', 'central', 'office', 'other')),
    department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Application Settings (Configurable institutional rules)
CREATE TABLE IF NOT EXISTS public.app_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL DEFAULT '{}'::jsonb,
    description TEXT,
    updated_by UUID,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.app_settings (key, value, description)
VALUES
    ('allowed_email_domains', '[]'::jsonb, 'Optional list of allowed university email domains (empty allows any valid email until RUET confirms policy).'),
    ('require_institutional_verification', 'false'::jsonb, 'Whether institutional student/staff verification is strictly required before submitting booking requests.'),
    ('pending_requests_hold_slot', 'false'::jsonb, 'Whether pending submitted booking requests temporarily block new requests for the same slot.'),
    ('support_email', '"support@ruet.ac.bd"'::jsonb, 'Campus support contact email displayed on help and access pages.')
ON CONFLICT (key) DO NOTHING;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_departments_faculty_id ON public.departments(faculty_id);
CREATE INDEX IF NOT EXISTS idx_facility_units_department_id ON public.facility_units(department_id);
CREATE INDEX IF NOT EXISTS idx_facility_units_unit_type ON public.facility_units(unit_type);
