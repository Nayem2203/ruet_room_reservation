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

## Verification & Testing Commands

- **Run Test Suite:**
  ```bash
  npm run test
  ```
- **Run TypeScript Typecheck:**
  ```bash
  npm run typecheck
  ```
- **Run ESLint:**
  ```bash
  npm run lint
  ```
- **Create Production Build:**
  ```bash
  npm run build
  ```
