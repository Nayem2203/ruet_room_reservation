import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'

describe('PostgreSQL Migrations & Schema Integrity', () => {
  const migrationsDir = path.resolve(__dirname, '../../db/migrations')

  it('should have all 12 migration files present in db/migrations', () => {
    const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql'))
    expect(files.length).toBe(12)

    expect(files).toContain('20261027000001_core_academic_units.sql')
    expect(files).toContain('20261027000002_profiles_and_roles.sql')
    expect(files).toContain('20261027000003_organizations_and_memberships.sql')
    expect(files).toContain('20261027000004_rooms_and_facilities.sql')
    expect(files).toContain('20261027000005_workflows_and_bookings.sql')
    expect(files).toContain('20261027000006_documents_notifications_audit.sql')
    expect(files).toContain('20261027000007_row_level_security.sql')
    expect(files).toContain('20261027000008_booking_engine.sql')
    expect(files).toContain('20261027000009_reports_and_blocks.sql')
    expect(files).toContain('20261027000010_auditorium_cafeteria_workflow.sql')
    expect(files).toContain('20261027000011_governance_separation_of_duties.sql')
    expect(files).toContain('20261027000012_security_office_seen.sql')
  })

  it('migrations should contain zero Supabase auth.uid(), auth.users, or supabase references', () => {
    const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql'))
    for (const file of files) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8')
      expect(sql).not.toMatch(/\bauth\.uid\b/i)
      expect(sql).not.toMatch(/\bauth\.users\b/i)
      expect(sql).not.toMatch(/supabase/i)
    }
  })

  it('migration 001 should define faculties, departments, facility_units, and app_settings', () => {
    const sql = fs.readFileSync(path.join(migrationsDir, '20261027000001_core_academic_units.sql'), 'utf-8')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.faculties')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.departments')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.facility_units')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.app_settings')
    expect(sql).toContain('needs_admin_review BOOLEAN NOT NULL DEFAULT TRUE')
  })

  it('migration 002 should define auth_users, user_sessions, current_app_user_id(), profiles, and role_assignments', () => {
    const sql = fs.readFileSync(path.join(migrationsDir, '20261027000002_profiles_and_roles.sql'), 'utf-8')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.auth_users')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.user_sessions')
    expect(sql).toContain('current_app_user_id()')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.profiles')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.role_assignments')
    expect(sql).toContain('handle_new_user()')
  })

  it('migration 003 should define organizations and active membership partial index', () => {
    const sql = fs.readFileSync(path.join(migrationsDir, '20261027000003_organizations_and_memberships.sql'), 'utf-8')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.organizations')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.organization_memberships')
    expect(sql).toContain('can_apply_for_bookings BOOLEAN NOT NULL DEFAULT FALSE')
    expect(sql).toContain('CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_org_membership')
  })

  it('migration 004 should define rooms, facilities catalog, and room blocks', () => {
    const sql = fs.readFileSync(path.join(migrationsDir, '20261027000004_rooms_and_facilities.sql'), 'utf-8')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.rooms')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.facility_catalog')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.room_facilities')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.room_blocks')
    expect(sql).toContain('booking_enabled BOOLEAN NOT NULL DEFAULT FALSE')
  })

  it('migration 005 should define workflows, booking_requests, and GiST exclusion constraint', () => {
    const sql = fs.readFileSync(path.join(migrationsDir, '20261027000005_workflows_and_bookings.sql'), 'utf-8')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.approval_workflows')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.booking_requests')
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.confirmed_bookings')
    expect(sql).toContain('no_overlapping_confirmed_bookings')
    expect(sql).toContain('EXCLUDE USING gist')
  })

  it('migration 007 should enable RLS on domain tables using current_app_user_id()', () => {
    const sql = fs.readFileSync(path.join(migrationsDir, '20261027000007_row_level_security.sql'), 'utf-8')
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY')
    expect(sql).toContain('public.is_super_admin()')
    expect(sql).toContain('public.has_scoped_role')
    expect(sql).toContain('public.current_app_user_id()')
  })
})
