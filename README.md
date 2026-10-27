# RUET Room Reservation and Management System

A multi-tenant academic and administrative room booking system for Rajshahi University of Engineering & Technology (RUET).

---

## Technology Stack

- **Framework:** Next.js (App Router) + React 19 + TypeScript (Strict Mode)
- **Styling:** Tailwind CSS + Radix UI / shadcn/ui foundation + Lucide React
- **Authentication & Sessions:** Supabase Auth with `@supabase/ssr` (HttpOnly, Secure, SameSite cookie sessions)
- **Database:** PostgreSQL (via Supabase) with 17 normalized tables and Row Level Security (RLS)
- **Storage:** Supabase Storage (strictly private buckets: `verification-documents`, `templates`, `generated-applications`)
- **Concurrency Control:** PostgreSQL GiST range exclusion constraints (`tstzrange` overlap checks) preventing double-booking
- **Validation & Date:** Zod + React Hook Form + `date-fns` (Timezone: `Asia/Dhaka`)
- **Testing:** Vitest, React Testing Library, and Playwright

---

## Project Structure

```text
ruet_room_reservation/
├── docs/                             # Specification packs and phase reports
│   ├── implementation-analysis.md    # Comprehensive system architecture analysis
│   └── phase-reports/                # Checkpoint reports for every phase
├── src/
│   ├── app/                          # Next.js App Router (pages and API handlers)
│   │   ├── (public)/                 # Public discovery pages
│   │   ├── (auth)/                   # Authentication pages
│   │   ├── (applicant)/              # Applicant dashboard & booking wizard
│   │   ├── (department)/             # Department admin scoped views
│   │   ├── (central-admin)/          # Central facility admin scoped views
│   │   ├── (super-admin)/            # Global platform administration
│   │   └── api/health/route.ts       # System health check route handler
│   ├── lib/supabase/                 # Supabase client factories
│   │   ├── client.ts                 # Browser client (public anon key)
│   │   ├── server.ts                 # Server client (SSR cookies)
│   │   └── admin.ts                  # Server-only admin client (service-role key)
│   ├── server/                       # Server-side business logic and utilities
│   │   ├── auth/get-session.ts       # Secure user session resolution
│   │   ├── permissions/              # Scoped RBAC guards and assertions
│   │   ├── audit/audit-logger.ts     # Sanitized structured audit logging
│   │   ├── errors/app-error.ts       # Standardized API error responses
│   │   └── validators/env.validator.ts # Zod environment validation
│   └── types/database.types.ts       # Generated TypeScript database types
├── supabase/
│   ├── migrations/                   # 7 versioned PostgreSQL migrations
│   └── seed.sql                      # Verified RUET faculties and 18 departments seed
├── tests/unit/                       # Vitest unit test suites
└── vitest.config.ts                  # Vitest configuration
```

---

## Getting Started

### 1. Prerequisites
- Node.js v20+ LTS installed
- npm or pnpm installed
- A Supabase project (local CLI or cloud-hosted at [supabase.com](https://supabase.com))

### 2. Environment Configuration
Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in your Supabase project credentials in `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_DEFAULT_TIMEZONE=Asia/Dhaka
```

### 3. Database Migrations & Seeding
Apply migrations from `supabase/migrations/` in sequential order against your PostgreSQL instance:
1. `20261027000001_core_academic_units.sql`
2. `20261027000002_profiles_and_roles.sql`
3. `20261027000003_organizations_and_memberships.sql`
4. `20261027000004_rooms_and_facilities.sql`
5. `20261027000005_workflows_and_bookings.sql`
6. `20261027000006_documents_notifications_audit.sql`
7. `20261027000007_row_level_security.sql`

Then run the repeatable seed script:
```bash
# Using Supabase CLI:
supabase db reset
# Or execute supabase/seed.sql directly via SQL editor / psql
```

### 4. Running the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the application.  
Access [http://localhost:3000/api/health](http://localhost:3000/api/health) to inspect the system health status.

---

## Role-Based Access Control (RBAC) Matrix

| Capability / Resource | General Student | Club Booking Rep | Approver / Reviewer | Dept / Facility Admin | Super Admin |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Browse Rooms & Check Availability** | Yes | Yes | Yes | Yes | Yes |
| **Submit Individual Booking Request** | Yes | Yes | Yes | Yes | Yes |
| **Submit Club/Org Booking Request** | No | Yes (Explicitly authorized) | No | No | Yes |
| **Register New Student Club / Org** | Yes | Yes | Yes | Yes | Yes |
| **View Official Printable Application Slip** | Yes (Own) | Yes (Own) | Yes (Routed) | Yes (Scoped) | Yes (All) |
| **Export iCalendar (.ics) for Confirmed Room** | Yes | Yes | Yes | Yes | Yes |
| **Approver Review Queue (`/approvals`)** | No (Restricted) | No (Restricted) | Yes (Routed) | Yes (Unit scope) | Yes (All) |
| **Review Club Registration (`/admin/organizations/review`)**| No (Restricted) | No (Restricted) | DSW / Reviewers | Yes | Yes |
| **Manage Rooms & Blackout Blocks (`/admin/rooms`)** | No (Restricted) | No (Restricted) | No | Yes (Scoped) | Yes (All) |
| **View Operational Reports & CSV (`/admin/reports`)** | No (Restricted) | No (Restricted) | No | Yes (Scoped) | Yes (All) |
| **Inspect Immutable Security Audit Logs (`/admin/audit-logs`)**| No (Restricted) | No (Restricted) | No | Auditor | Yes |

---

## Administrator Operations Guide

### 1. Adding a Room & Configuring Facilities
1. Sign in with a `facility_admin` or `super_admin` account.
2. Navigate to **Manage** (`/admin/rooms`).
3. Fill in the room details: Room Code (e.g., `CSE-SEM-301`), Name, Building, Floor, Capacity, and Owner Unit.
4. Select the designated **Approval Workflow**.
5. Rooms are created with `booking_enabled: false` by default for safety until equipment and capacity are inspected. Toggle **Enable Booking** when verified.

### 2. Scheduling Room Maintenance or Blackout Blocks
1. Go to **Manage** (`/admin/rooms`) → **Schedule Lockout / Block** tab.
2. Select the room, date, start/end time, block type (`maintenance`, `exam`, `university_event`, `manual_block`), and provide a reason.
3. Once created, the room's calendar availability will immediately show as blocked, and student booking attempts will be rejected.

### 3. Reviewing Club Registrations
1. Designated reviewers (e.g., DSW) navigate to **Reviewer** (`/admin/organizations/review`).
2. Inspect submitted recognition letters, adviser endorsements, and proposed representative information.
3. Add a **Public Note** (visible to the student) and an **Internal Note** (private audit log).
4. Select decision: `verified`, `changes_requested`, `under_review`, or `rejected`.

### 4. Authorizing Booking Representatives
1. Once a club is verified, navigate to the club page → **Admin** → **Members**.
2. Club administrators can approve membership requests.
3. Explicitly toggle **Authorize Booking Representative** (`can_apply_for_bookings = true`) only for students permitted to request rooms on behalf of the club.

---

## Database Backup and Disaster Recovery

### Automated Database Backup
To perform an automated backup of all 20 PostgreSQL tables into a timestamped JSON archive:
```bash
node scripts/backup-database.mjs
```
The backup archive will be safely generated under `backups/backup-YYYY-MM-DD-HHMMSS.json`.

### Verifying Backup Integrity
To inspect and verify the integrity of the latest backup archive:
```bash
node scripts/verify-backup.mjs
```

---

## Verification & Testing Commands

- **Run Automated Test Suite:**
  ```bash
  npm run test
  ```
- **Run TypeScript Strict Typecheck:**
  ```bash
  npm run typecheck
  ```
- **Create Production Build:**
  ```bash
  npm run build
  ```

---

## Institutional Reality Notice
This platform is architected for Rajshahi University of Engineering & Technology (RUET). All academic faculties, departments, and sample room inventories have been seeded using public verified university records. Production booking schedules, approver rosters, and policy lead times must be confirmed by authorized RUET administrative stakeholders before official institutional launch.

