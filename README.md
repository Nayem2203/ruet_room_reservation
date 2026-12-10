# RUET Room Reservation & Facility Governance Platform

A full-stack university room booking, multi-stage approval workflow, club verification, and facility inventory management platform for **Rajshahi University of Engineering & Technology (RUET)** — powered by **Next.js 16 App Router**, **React 19**, **TypeScript**, and standalone **PostgreSQL (`pg`)**.

---

## Technology Stack

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript (Strict Mode)
- **Styling:** Tailwind CSS v4 + Lucide React + Light/Dark Theme Toggle
- **Database:** Standalone PostgreSQL (`pg` connection pool) with 24 normalized tables, Row Level Security (`current_app_user_id()`), and GiST exclusion constraints (`no_overlapping_confirmed_bookings`)
- **Authentication & Sessions:** Custom `scrypt` password hashing (`crypto.scrypt`) + HttpOnly `ruet_session` cookies backed by SHA-256 hashed tokens in `public.user_sessions`
- **Private Storage & Official PDFs:** Local filesystem private storage (`./storage`) protected by MIME + magic-byte inspection, path-traversal guards, HMAC-signed download tokens, and server-side A4 PDF generation via `pdf-lib`
- **Email & Notifications:** Outgoing notification queue with `nodemailer` SMTP transport, exponential retry backoff, and `dev_log` fallback
- **Validation & Timezone:** Zod (`Asia/Dhaka` / `UTC+06:00` campus schedule alignment)
- **Testing:** Vitest

---

## Project Structure

```text
ruet_room_reservation/
├── db/
│   ├── migrations/                   # 9 pure-PostgreSQL migrations
│   └── seed.sql                      # 4 faculties, 18 RUET departments, 20 units, 25 rooms
├── scripts/
│   ├── migrate.mjs                   # Runs db/migrations/*.sql idempotently
│   ├── seed.mjs                      # Executes db/seed.sql
│   ├── backup-database.mjs           # Exports all 24 tables to backups/*.json
│   ├── verify-backup.mjs             # Validates latest JSON backup archive
│   └── restore-database.mjs          # Transactional restore into PostgreSQL
├── src/
│   ├── app/                          # Next.js pages and REST API route handlers
│   ├── components/                   # Shared UI, Navbar, ThemeProvider/ThemeToggle
│   ├── lib/
│   │   ├── api/client.ts             # Cookie-authenticated API fetch wrapper
│   │   ├── auth/                     # Client auth store & hooks
│   │   ├── booking/utils.ts          # Asia/Dhaka date/time & availability checks
│   │   └── db/pool.ts                # Server-only pg Pool & transaction helpers
│   ├── server/
│   │   ├── auth/                     # Password hashing, session management, guards
│   │   ├── audit/audit-logger.ts     # Structured PostgreSQL audit logging
│   │   ├── notifications/            # In-app + nodemailer queue & retry processor
│   │   ├── pdf/                      # pdf-lib official A4 slip & certificate engine
│   │   ├── permissions/              # Scoped RBAC & organization guards
│   │   ├── storage/                  # Private file storage & HMAC download tokens
│   │   └── validators/               # Zod request & environment validators
│   └── types/database.types.ts       # TypeScript table definitions
└── tests/unit/                       # Vitest unit test suites
```

---

## Getting Started

### 1. Prerequisites
- Node.js v20+ LTS and npm
- PostgreSQL 16+ (with `uuid-ossp` and `btree_gist` extensions available — both are included in standard PostgreSQL builds)

### 2. Environment Configuration
Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Configure your PostgreSQL connection and session secret in `.env.local`:
```env
DATABASE_URL=postgresql://postgres:your_password@localhost:5432/ruet_rooms
SESSION_SECRET=replace-with-a-random-32-character-secret
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_DEFAULT_TIMEZONE=Asia/Dhaka
STORAGE_ROOT=./storage
```

*(Optional SMTP configuration: set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` to send real outgoing emails; otherwise emails are logged in `dev_log` mode.)*

### 3. Database Migrations & Seeding
Run the PostgreSQL migration runner and seed script:

```bash
npm run db:migrate
npm run db:seed
```

This creates all 24 domain tables, booking engine SQL functions (`create_booking_request`, `submit_booking_draft`, `decide_booking_request`, `cancel_booking_request`, `resubmit_booking_request`), GiST anti-double-booking constraints, and seeds RUET's 4 faculties, 18 departments, 20 facility units, workflows, and 25 rooms.

### 4. Bootstrapping Super Admin & Department Admins
Create or promote a Super Admin user directly from the terminal:

```bash
npm run admin:bootstrap -- --email admin@ruet.ac.bd --name "RUET Super Admin" --password "StrongPassword123!"
```

Assign a Department Admin for a specific department (e.g., `CSE`):

```bash
npm run admin:assign-dept -- --email head.cse@ruet.ac.bd --dept CSE
```

### 5. Running the Development Server

```bash
npm run dev
```

- App URL: [http://localhost:3000](http://localhost:3000)
- Health endpoint: [http://localhost:3000/api/health](http://localhost:3000/api/health)

---

## Backup & Disaster Recovery Commands

```bash
npm run db:backup         # Export all tables to backups/backup-*.json
npm run db:verify-backup  # Validate backup archive structure and row counts
npm run db:restore        # Restore latest (or specified) backup archive transactionally
```

---

## Verification & Testing Commands

```bash
npm run typecheck         # TypeScript strict typecheck
npm run lint              # ESLint check
npm run test              # Vitest unit test suite
npm run build             # Production Next.js build
```
