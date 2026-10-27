-- Migration: 20261027000009_reports_and_blocks.sql
-- Description: Room blocks & schedules management policies, read_at for notifications, and reporting helpers

-- 1. Add read_at to notifications table
ALTER TABLE public.notifications 
    ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

-- 2. Allow admins to manage room blocks (maintenance, exams, campus events)
CREATE POLICY "Admins can manage room blocks" ON public.room_blocks
    FOR ALL TO authenticated USING (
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
CREATE POLICY "Admins can manage availability rules" ON public.room_availability_rules
    FOR ALL TO authenticated USING (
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

-- 4. Mark notifications read helper
CREATE OR REPLACE FUNCTION public.mark_notifications_read()
RETURNS VOID AS $$
BEGIN
    UPDATE public.notifications
    SET read_at = NOW(), status = 'sent'
    WHERE recipient_user_id = auth.uid() AND read_at IS NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.mark_notifications_read() TO authenticated;
