-- Migration: 20261027000012_security_office_seen.sql
-- Description: Track when RUET Security Office views and acknowledges approved venue requisitions.

ALTER TABLE public.booking_requests
    ADD COLUMN IF NOT EXISTS security_seen_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS security_seen_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
