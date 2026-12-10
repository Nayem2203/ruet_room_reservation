-- Migration: 20261027000009_reports_and_blocks.sql
-- Description: Room blocks & schedules management policies, migration tracking, and notification helpers

-- 1. Schema migration ledger
CREATE TABLE IF NOT EXISTS public.schema_migrations (
    version TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Allow admins to manage room blocks (maintenance, exams, campus events)
DROP POLICY IF EXISTS "Admins can manage room blocks" ON public.room_blocks;
CREATE POLICY "Admins can manage room blocks" ON public.room_blocks
    FOR ALL USING (
        public.is_super_admin() OR
        EXISTS (
            SELECT 1 FROM public.rooms r
            WHERE r.id = room_blocks.room_id
              AND (
                  public.has_scoped_role('department_admin', 'facility_unit', r.owner_unit_id) OR
                  public.has_scoped_role('facility_admin', 'facility_unit', r.owner_unit_id)
              )
        )
    );

-- 3. Allow admins to manage room availability rules
DROP POLICY IF EXISTS "Admins can manage availability rules" ON public.room_availability_rules;
CREATE POLICY "Admins can manage availability rules" ON public.room_availability_rules
    FOR ALL USING (
        public.is_super_admin() OR
        EXISTS (
            SELECT 1 FROM public.rooms r
            WHERE r.id = room_availability_rules.room_id
              AND (
                  public.has_scoped_role('department_admin', 'facility_unit', r.owner_unit_id) OR
                  public.has_scoped_role('facility_admin', 'facility_unit', r.owner_unit_id)
              )
        )
    );

-- 4. Workflow visibility
DROP POLICY IF EXISTS "Authenticated users can view active workflows" ON public.approval_workflows;
CREATE POLICY "Authenticated users can view active workflows" ON public.approval_workflows
    FOR SELECT USING (is_active = TRUE OR public.is_super_admin());

DROP POLICY IF EXISTS "Authenticated users can view active workflow steps" ON public.approval_workflow_steps;
CREATE POLICY "Authenticated users can view active workflow steps" ON public.approval_workflow_steps
    FOR SELECT USING (is_active = TRUE OR public.is_super_admin());

-- 5. Mark notifications read helper
CREATE OR REPLACE FUNCTION public.mark_notifications_read()
RETURNS VOID AS $$
DECLARE
    v_uid UUID := public.current_app_user_id();
BEGIN
    IF v_uid IS NULL THEN
        RETURN;
    END IF;
    UPDATE public.notifications
    SET read_at = NOW(), status = 'sent'
    WHERE recipient_user_id = v_uid AND read_at IS NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
