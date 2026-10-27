# RUET Room Booking and Management System
## Comprehensive Documentation Analysis and System Architecture Report

**Target Project:** Rajshahi University of Engineering & Technology (RUET) Room Reservation System  
**Document Location:** `docs/implementation-analysis.md`  
**Author:** Lead Software Architect & Senior Full-Stack Developer  
**Status:** Awaiting User Approval (Pre-Phase 0)  
**Date:** October 2026  

---

## 1. Executive Understanding of the Project

The Rajshahi University of Engineering & Technology (RUET) Room Reservation System is an enterprise-grade, multi-tenant academic and administrative facility reservation platform. The system bridges physical campus spaces (classrooms, laboratories, seminar halls, auditoriums, conference rooms, jury rooms, and event grounds) with students, faculty, student clubs/societies, department administrations, central university authorities (e.g., Directorate of Students' Welfare - DSW), and executive university administration.

### Core Architectural Principles
1. **Strict Decoupling of Identity and Authority:**
   Holding a university email address confirms mailbox ownership only. It does not prove active student enrollment, club leadership, or booking authority. The system enforces five distinct lifecycle states:
   - **Email Verification:** User controls the email account.
   - **Institutional Status:** Confirmed student, faculty, or staff status at RUET.
   - **Organization Verification:** Verified legal existence and university recognition of a club/society.
   - **Organization Membership:** User is an active member of an approved organization.
   - **Booking Permission:** User has explicit, time-bounded authorization (`can_apply_for_bookings = true`) to represent the organization.
2. **One Account, Dual Booking Modes:**
   A student holds exactly one account. From this single profile, they can submit personal academic bookings (in their own name) or, if authorized, submit bookings on behalf of an approved organization.
3. **Database-Driven Routing (No Hardcoding):**
   Approval routing is strictly determined by foreign key relationships (`rooms.owner_unit_id` → `facility_units.id` → `approval_workflows.id`). The system never parses strings like `"CSE Seminar Room"` to route requests.
4. **Concurrency-Safe Atomic Approvals:**
   The system prevents double-booking at the database level using PostgreSQL range exclusion constraints (`tstzrange` + `btree_gist`) or transaction-safe locking RPCs.
5. **Formal Legal Document Generation:**
   The platform generates formal PDF applications matching official RUET administrative formats, complete with tracking numbers, applicant snapshots, and clear disclaimers that an application is not proof of approval.

---

## 2. Summary of Specification Files

| Document | Primary Scope & Summary |
| :--- | :--- |
| **`README.md`** | **Index & Precedence Rules:** Establishes reading sequence, architectural rules, tech stack constraints (Next.js App Router, Supabase Auth, PostgreSQL, Supabase Storage; no MongoDB), and source-of-truth precedence (`backend.md` > `details.md` > `frontend.md` > `ui-ux.md`). |
| **`details.md`** | **Product Requirements & Domain Logic:** Defines 6 user personas, room directory rules, configurable facilities with integer quantities/conditions, 6-step booking wizard, status lifecycles, sequential approval workflows, notifications, organization verification, and dual-mode booking flows. |
| **`ruet-research.md`** | **Institutional Reality & Seed Verification:** Compiles official public RUET data (4 faculties, 18 departments, DSW facility support). Defines items that must **never** be fabricated (room lists, approver rosters, official signatures, student roll email formats) and outlines the admin discovery checklist. |
| **`seed-data-rules.md`** | **Seed Policy & Governance:** Mandates that all seeded academic units include `source_url`, `source_checked_at`, and `needs_admin_review = true`. Strictly forbids pre-seeding fake rooms, approvers, or verified clubs. Mandates that all rooms start with `booking_enabled = false`. |
| **`ui-ux.md`** | **Design System & Interaction Standards:** Full design token system (Inter + Noto Sans Bengali fallback, deep blue `#1D4ED8` light / `#60A5FA` dark, teal accents, semantic alert palettes), WCAG 2.2 AA accessibility, responsive card/table behaviors, visual calendar legends, vertical progress timelines, and separate styling from formal PDFs. |
| **`frontend.md`** | **Frontend Architecture:** Next.js App Router directory structure, component hierarchy, route groups (`(public)`, `(auth)`, `(applicant)`, `(department)`, `(central-admin)`, `(super-admin)`), React Hook Form + Zod client validation, TanStack Table/Query integration, `date-fns` with `Asia/Dhaka` timezone handling. |
| **`backend.md`** | **Backend Architecture & Security Matrix:** 17 normalized PostgreSQL tables, UUID keys, `@supabase/ssr` cookie authentication, Row Level Security (RLS) policies, atomic conflict prevention, private Supabase Storage buckets, server-side PDF generation, retryable notifications, and audit logging. |
| **`phases.md`** | **Implementation Roadmap:** Step-by-step phased execution plan (Phases 0 through 3). Defines acceptance criteria, deliverables, and stop-and-wait approval gates for each phase. |

---

## 3. Technology Stack Specification

```mermaid
graph TD
    Client[Next.js 14/15 App Router Frontend]
    UI[Tailwind CSS + shadcn/ui + Radix UI + Lucide]
    Forms[React Hook Form + Zod Validation]
    State[TanStack Query / Server Actions]
    
    API[Next.js Server Route Handlers / Services]
    PDF[Server-side PDF Generator @react-pdf / pdf-lib]
    Auth[Supabase Auth SSR Cookie Sessions]
    
    DB[(PostgreSQL Database via Supabase)]
    Storage[Supabase Storage Private Buckets]
    RLS[Row Level Security & Database Functions]

    Client --> UI
    Client --> Forms
    Client --> State
    State --> API
    API --> Auth
    API --> PDF
    API --> DB
    API --> Storage
    DB --> RLS
```

- **Runtime & Language:** Node.js (LTS v20+), TypeScript (strict mode enabled).
- **Frontend Framework:** Next.js (App Router, React Server Components, Server Actions).
- **Styling & UI Components:** Vanilla Tailwind CSS + shadcn/ui (Radix UI primitives) + Lucide React.
- **Calendar & Tables:** FullCalendar React (or lightweight accessible schedule grid) + TanStack Table.
- **Forms & Validation:** React Hook Form + Zod (isomorphic schemas shared between client and server).
- **Authentication & Sessions:** Supabase Auth via `@supabase/ssr` using HttpOnly, Secure, SameSite cookies.
- **Database Engine:** PostgreSQL (Supabase managed or local Supabase CLI) with extensions (`uuid-ossp`, `btree_gist`).
- **File Storage:** Supabase Storage (strictly private buckets: `verification-documents`, `templates`, `generated-applications`).
- **Date & Time Handling:** `date-fns` with `date-fns-tz` locked to `Asia/Dhaka` (UTC+6).
- **PDF Engine:** Server-side PDF generation (`@react-pdf/renderer` or `pdf-lib`).
- **Testing Suite:** Vitest, React Testing Library, Playwright (end-to-end), and Supabase DB migration tests.

---

## 4. Proposed Database Architecture & Entities

The database utilizes PostgreSQL with full normalization, foreign key integrity, check constraints, and dedicated indexes.

```mermaid
erDiagram
    FACULTIES ||--o{ DEPARTMENTS : contains
    DEPARTMENTS ||--o{ FACILITY_UNITS : "owns/maps to"
    FACILITY_UNITS ||--o{ ROOMS : owns
    FACILITY_UNITS ||--o{ APPROVAL_WORKFLOWS : defines
    FACILITY_UNITS ||--o{ APPLICATION_TEMPLATES : owns
    
    PROFILES ||--o{ ORGANIZATION_MEMBERSHIPS : holds
    PROFILES ||--o{ ROLE_ASSIGNMENTS : assigned
    PROFILES ||--o{ BOOKING_REQUESTS : submits
    
    ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERSHIPS : includes
    ORGANIZATIONS ||--o{ ORGANIZATION_VERIFICATION_DOCUMENTS : submits
    ORGANIZATIONS ||--o{ ORGANIZATION_REGISTRATION_REVIEWS : audited_by
    ORGANIZATIONS ||--o{ BOOKING_REQUESTS : "booked for"
    
    APPROVAL_WORKFLOWS ||--o{ APPROVAL_WORKFLOW_STEPS : contains
    APPROVAL_WORKFLOWS ||--o{ ROOMS : assigns
    
    ROOMS ||--o{ ROOM_FACILITIES : has
    FACILITY_CATALOG ||--o{ ROOM_FACILITIES : categorized_by
    ROOMS ||--o{ ROOM_BLOCKS : scheduled_with
    ROOMS ||--o{ CONFIRMED_BOOKINGS : locks
    
    BOOKING_REQUESTS ||--o{ APPROVAL_ACTIONS : tracks
    BOOKING_REQUESTS ||--o{ APPLICATION_DOCUMENTS : generates
    BOOKING_REQUESTS ||--|| CONFIRMED_BOOKINGS : confirms
```

### Complete Schema Specifications

#### 1. Academic & Administrative Structure
- **`faculties`:** `id (UUID PK)`, `name (TEXT)`, `code (TEXT UNIQUE)`, `is_active (BOOLEAN)`, `created_at`, `updated_at`.
- **`departments`:** `id (UUID PK)`, `faculty_id (UUID FK -> faculties)`, `name (TEXT)`, `code (TEXT UNIQUE)`, `official_website_url (TEXT)`, `is_active (BOOLEAN)`, `needs_admin_review (BOOLEAN DEFAULT TRUE)`, `source_url (TEXT)`, `created_at`, `updated_at`.
- **`facility_units`:** `id (UUID PK)`, `name (TEXT)`, `unit_type (TEXT: 'department' | 'central' | 'office' | 'other')`, `department_id (UUID FK NULLABLE -> departments)`, `is_active (BOOLEAN)`, `created_at`, `updated_at`.

#### 2. User Profiles & Role-Based Access Control
- **`profiles`:** `id (UUID PK -> auth.users.id ON DELETE CASCADE)`, `full_name (TEXT)`, `email_normalized (TEXT UNIQUE)`, `student_or_staff_id (TEXT NULLABLE)`, `user_category (TEXT: 'student' | 'faculty' | 'staff' | 'other')`, `department_id (UUID FK NULLABLE -> departments)`, `institutional_status (TEXT: 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended')`, `institutional_verified_at (TIMESTAMPTZ NULLABLE)`, `institutional_verified_by (UUID FK NULLABLE -> profiles.id)`, `avatar_path (TEXT NULLABLE)`, `created_at`, `updated_at`.
- **`role_assignments`:** `id (UUID PK)`, `user_id (UUID FK -> profiles.id)`, `role_key (TEXT: 'super_admin' | 'department_admin' | 'facility_admin' | 'approver' | 'organization_admin' | 'booking_representative' | 'auditor')`, `scope_type (TEXT: 'global' | 'department' | 'facility_unit' | 'organization')`, `scope_id (UUID NULLABLE)`, `granted_by (UUID FK -> profiles.id)`, `valid_from (TIMESTAMPTZ)`, `valid_until (TIMESTAMPTZ NULLABLE)`, `revoked_at (TIMESTAMPTZ NULLABLE)`, `created_at`.

#### 3. Organizations, Verification & Memberships
- **`organizations`:** `id (UUID PK)`, `name (TEXT)`, `slug (TEXT UNIQUE)`, `organization_type (TEXT: 'department_club' | 'central_club' | 'university_society' | 'student_team' | 'department_unit' | 'other')`, `department_id (UUID FK NULLABLE -> departments)`, `description (TEXT)`, `official_contact_email (TEXT NULLABLE)`, `website_url (TEXT NULLABLE)`, `verification_status (TEXT: 'draft' | 'submitted' | 'under_review' | 'changes_requested' | 'verified' | 'rejected' | 'suspended')`, `verification_authority_unit_id (UUID FK NULLABLE -> facility_units.id)`, `submitted_by (UUID FK -> profiles.id)`, `verified_by (UUID FK NULLABLE -> profiles.id)`, `verified_at (TIMESTAMPTZ NULLABLE)`, `verification_notes_internal (TEXT NULLABLE)`, `rejection_reason (TEXT NULLABLE)`, `current_committee_valid_from (TIMESTAMPTZ NULLABLE)`, `current_committee_valid_until (TIMESTAMPTZ NULLABLE)`, `created_at`, `updated_at`.
- **`organization_verification_documents`:** `id (UUID PK)`, `organization_id (UUID FK -> organizations.id ON DELETE CASCADE)`, `uploaded_by (UUID FK -> profiles.id)`, `document_type (TEXT: 'recognition_letter' | 'committee_list' | 'advisor_endorsement' | 'authorization_letter' | 'other')`, `storage_path (TEXT NOT NULL)`, `original_filename (TEXT NOT NULL)`, `mime_type (TEXT NOT NULL)`, `size_bytes (BIGINT NOT NULL)`, `review_status (TEXT: 'pending' | 'accepted' | 'rejected')`, `reviewed_by (UUID FK NULLABLE -> profiles.id)`, `reviewed_at (TIMESTAMPTZ NULLABLE)`, `review_note (TEXT NULLABLE)`, `created_at`.
- **`organization_memberships`:** `id (UUID PK)`, `organization_id (UUID FK -> organizations.id ON DELETE CASCADE)`, `user_id (UUID FK -> profiles.id ON DELETE CASCADE)`, `membership_status (TEXT: 'requested' | 'active' | 'declined' | 'revoked' | 'expired')`, `organization_role (TEXT: 'member' | 'president' | 'general_secretary' | 'advisor' | 'booking_representative' | 'organization_admin' | 'other')`, `can_apply_for_bookings (BOOLEAN NOT NULL DEFAULT FALSE)`, `valid_from (TIMESTAMPTZ NULLABLE)`, `valid_until (TIMESTAMPTZ NULLABLE)`, `requested_at (TIMESTAMPTZ DEFAULT NOW())`, `decided_at (TIMESTAMPTZ NULLABLE)`, `decided_by (UUID FK NULLABLE -> profiles.id)`, `notes (TEXT NULLABLE)`, `created_at`, `updated_at`. *(Partial Unique Index on `organization_id, user_id` where `membership_status = 'active'`)*.
- **`organization_registration_reviews`:** `id (UUID PK)`, `organization_id (UUID FK -> organizations.id)`, `reviewer_id (UUID FK -> profiles.id)`, `action (TEXT: 'submitted' | 'assigned' | 'under_review' | 'changes_requested' | 'verified' | 'rejected' | 'suspended' | 'reinstated')`, `public_note (TEXT NULLABLE)`, `internal_note (TEXT NULLABLE)`, `created_at (TIMESTAMPTZ DEFAULT NOW())`.

#### 4. Rooms, Facilities & Availability Engine
- **`rooms`:** `id (UUID PK)`, `room_code (TEXT UNIQUE)`, `name (TEXT)`, `description (TEXT NULLABLE)`, `room_type (TEXT: 'classroom' | 'seminar_room' | 'conference_room' | 'exam_hall' | 'laboratory' | 'jury_room' | 'auditorium' | 'event_space' | 'other')`, `building (TEXT)`, `floor (TEXT)`, `map_location (TEXT NULLABLE)`, `capacity (INTEGER CHECK (capacity > 0))`, `owner_unit_id (UUID FK -> facility_units.id NOT NULL)`, `approval_workflow_id (UUID FK NULLABLE -> approval_workflows.id)`, `is_active (BOOLEAN DEFAULT TRUE)`, `visibility (TEXT: 'public' | 'authenticated' | 'private' DEFAULT 'public')`, `booking_enabled (BOOLEAN DEFAULT FALSE)`, `min_duration_minutes (INTEGER DEFAULT 30)`, `max_duration_minutes (INTEGER DEFAULT 480)`, `buffer_before_minutes (INTEGER DEFAULT 0)`, `buffer_after_minutes (INTEGER DEFAULT 0)`, `advance_booking_days (INTEGER DEFAULT 30)`, `cancellation_policy (TEXT NULLABLE)`, `created_at`, `updated_at`.
- **`facility_catalog`:** `id (UUID PK)`, `name (TEXT UNIQUE)`, `category (TEXT: 'audio_visual' | 'furniture' | 'utility' | 'computing' | 'other')`, `unit_label (TEXT)`, `is_active (BOOLEAN DEFAULT TRUE)`.
- **`room_facilities`:** `id (UUID PK)`, `room_id (UUID FK -> rooms.id ON DELETE CASCADE)`, `facility_id (UUID FK -> facility_catalog.id)`, `quantity (INTEGER CHECK (quantity >= 0))`, `notes (TEXT NULLABLE)`, `condition_status (TEXT: 'operational' | 'degraded' | 'non_functional' DEFAULT 'operational')`, `last_verified_at (TIMESTAMPTZ NULLABLE)`, `verified_by (UUID FK NULLABLE -> profiles.id)`, `created_at`, `updated_at`. *(Unique constraint: `(room_id, facility_id)`)*.
- **`room_availability_rules`:** `id (UUID PK)`, `room_id (UUID FK -> rooms.id ON DELETE CASCADE)`, `day_of_week (INTEGER CHECK (day_of_week BETWEEN 0 AND 6))`, `start_time (TIME)`, `end_time (TIME)`, `is_available (BOOLEAN DEFAULT TRUE)`, `effective_from (DATE NULLABLE)`, `effective_until (DATE NULLABLE)`.
- **`room_blocks`:** `id (UUID PK)`, `room_id (UUID FK -> rooms.id ON DELETE CASCADE)`, `start_at (TIMESTAMPTZ)`, `end_at (TIMESTAMPTZ)`, `reason (TEXT)`, `block_type (TEXT: 'maintenance' | 'exam' | 'university_event' | 'manual_block')`, `created_by (UUID FK -> profiles.id)`, `created_at`.

#### 5. Workflows, Bookings & Concurrency
- **`approval_workflows`:** `id (UUID PK)`, `name (TEXT)`, `owner_unit_id (UUID FK -> facility_units.id)`, `is_active (BOOLEAN DEFAULT TRUE)`, `version (INTEGER DEFAULT 1)`, `created_at`, `updated_at`.
- **`approval_workflow_steps`:** `id (UUID PK)`, `workflow_id (UUID FK -> approval_workflows.id ON DELETE CASCADE)`, `step_order (INTEGER NOT NULL)`, `step_name (TEXT NOT NULL)`, `approver_role_key (TEXT NOT NULL)`, `approver_scope_unit_id (UUID FK NULLABLE -> facility_units.id)`, `required_approval_count (INTEGER DEFAULT 1)`, `can_return_for_changes (BOOLEAN DEFAULT TRUE)`, `can_reject (BOOLEAN DEFAULT TRUE)`, `is_active (BOOLEAN DEFAULT TRUE)`. *(Unique: `(workflow_id, step_order)`)*.
- **`application_templates`:** `id (UUID PK)`, `name (TEXT)`, `owner_unit_id (UUID FK -> facility_units.id)`, `workflow_id (UUID FK NULLABLE -> approval_workflows.id)`, `version (INTEGER DEFAULT 1)`, `template_storage_path (TEXT NOT NULL)`, `mime_type (TEXT DEFAULT 'application/pdf')`, `is_active (BOOLEAN DEFAULT TRUE)`, `effective_from (TIMESTAMPTZ NOT NULL)`, `effective_until (TIMESTAMPTZ NULLABLE)`, `uploaded_by (UUID FK -> profiles.id)`, `created_at`.
- **`booking_requests`:** `id (UUID PK)`, `request_code (TEXT UNIQUE)`, `applicant_user_id (UUID FK -> profiles.id)`, `booking_mode (TEXT: 'individual' | 'organization')`, `organization_id (UUID FK NULLABLE -> organizations.id)`, `room_id (UUID FK -> rooms.id)`, `event_title (TEXT)`, `purpose (TEXT)`, `expected_attendees (INTEGER CHECK (expected_attendees > 0))`, `start_at (TIMESTAMPTZ)`, `end_at (TIMESTAMPTZ)`, `setup_notes (TEXT NULLABLE)`, `applicant_contact_snapshot (JSONB NOT NULL)`, `workflow_snapshot (JSONB NOT NULL)`, `room_owner_snapshot (JSONB NOT NULL)`, `organization_snapshot (JSONB NULLABLE)`, `status (TEXT: 'draft' | 'submitted' | 'under_review' | 'changes_requested' | 'approved' | 'rejected' | 'cancelled' | 'completed')`, `current_step_order (INTEGER DEFAULT 1)`, `submitted_at (TIMESTAMPTZ NULLABLE)`, `final_decided_at (TIMESTAMPTZ NULLABLE)`, `final_decided_by (UUID FK NULLABLE -> profiles.id)`, `final_decision_note (TEXT NULLABLE)`, `created_at`, `updated_at`.
- **`approval_actions`:** `id (UUID PK)`, `booking_request_id (UUID FK -> booking_requests.id ON DELETE CASCADE)`, `step_order (INTEGER NOT NULL)`, `actor_id (UUID FK -> profiles.id)`, `action (TEXT: 'submitted' | 'approved' | 'rejected' | 'changes_requested' | 'resubmitted' | 'cancelled')`, `public_comment (TEXT NULLABLE)`, `internal_note (TEXT NULLABLE)`, `created_at (TIMESTAMPTZ DEFAULT NOW())`.
- **`confirmed_bookings`:** `id (UUID PK)`, `room_id (UUID FK -> rooms.id ON DELETE CASCADE)`, `booking_request_id (UUID FK UNIQUE -> booking_requests.id ON DELETE RESTRICT)`, `start_at (TIMESTAMPTZ NOT NULL)`, `end_at (TIMESTAMPTZ NOT NULL)`, `status (TEXT: 'confirmed' | 'cancelled' DEFAULT 'confirmed')`, `created_at (TIMESTAMPTZ DEFAULT NOW())`.  
  *(Concurrency Constraint: PostgreSQL Exclusion Constraint using `USING GIST (room_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&)` where `status = 'confirmed'`)*.
- **`application_documents`:** `id (UUID PK)`, `booking_request_id (UUID FK -> booking_requests.id ON DELETE CASCADE)`, `template_id (UUID FK -> application_templates.id)`, `template_version (INTEGER NOT NULL)`, `storage_path (TEXT NOT NULL)`, `file_hash (TEXT NOT NULL)`, `document_type (TEXT: 'application' | 'revised_application' | 'approval_certificate')`, `version (INTEGER DEFAULT 1)`, `generated_by (UUID FK -> profiles.id)`, `generated_at (TIMESTAMPTZ DEFAULT NOW())`.
- **`notifications`:** `id (UUID PK)`, `recipient_user_id (UUID FK -> profiles.id)`, `channel (TEXT: 'in_app' | 'email')`, `event_type (TEXT)`, `title (TEXT)`, `body (TEXT)`, `payload (JSONB NULLABLE)`, `status (TEXT: 'pending' | 'sent' | 'failed' DEFAULT 'pending')`, `attempt_count (INTEGER DEFAULT 0)`, `next_retry_at (TIMESTAMPTZ NULLABLE)`, `sent_at (TIMESTAMPTZ NULLABLE)`, `failure_reason (TEXT NULLABLE)`, `created_at (TIMESTAMPTZ DEFAULT NOW())`.
- **`audit_logs`:** `id (UUID PK)`, `actor_id (UUID FK NULLABLE -> profiles.id)`, `action (TEXT NOT NULL)`, `entity_type (TEXT NOT NULL)`, `entity_id (UUID NOT NULL)`, `request_correlation_id (TEXT NULLABLE)`, `changes_before (JSONB NULLABLE)`, `changes_after (JSONB NULLABLE)`, `ip_address (TEXT NULLABLE)`, `user_agent (TEXT NULLABLE)`, `created_at (TIMESTAMPTZ DEFAULT NOW())`.

---

## 5. Authentication, Roles, Permissions, and Security

```mermaid
flowchart TD
    subgraph Client
        Req[API Request / Mutation]
    end
    
    subgraph Security Layer
        SSR[1. Supabase SSR Session Cookie Validation]
        Rate[2. Route Rate Limiting]
        Zod[3. Zod Schema Validation]
        RBAC[4. Scoped RBAC Service Guard]
        OrgGuard[5. Organization & Representative Authorization Guard]
        RLS[6. PostgreSQL Row Level Security]
    end
    
    subgraph Execution
        Action[Execute Transaction / Service / DB Query]
        Audit[Record Structured Audit Log]
    end
    
    Req --> SSR
    SSR --> Rate
    Rate --> Zod
    Zod --> RBAC
    RBAC --> OrgGuard
    OrgGuard --> RLS
    RLS --> Action
    Action --> Audit
```

### 1. Scope-Based RBAC Matrix
| Role | Permitted Scope | Capabilities |
| :--- | :--- | :--- |
| **Public Visitor** | None | View active public rooms, search directory, view public facility catalog. |
| **Student / Applicant** | Self | Edit personal profile, submit individual requests, submit requests for verified orgs where authorized, download generated PDFs, view own history. |
| **Org Representative** | Assigned Org | View org details, submit org bookings (`can_apply_for_bookings = true`), upload evidence, track org requests. |
| **Org Administrator** | Assigned Org | Manage org profile, approve/decline membership requests, grant/revoke representative permissions within org. |
| **Department Admin** | Assigned Dept Unit | Manage department rooms, update facility inventories, view dept requests, approve/reject dept-routed requests, configure dept templates. |
| **Central Admin (DSW)**| Assigned Central Unit | Manage central facilities (Auditorium, Cafeteria, etc.), review central booking requests, manage central blocks. |
| **Super Admin** | Global | Full platform governance, faculty/dept CRUD, room owner assignments, workflow configuration, audit log review, role assignment. |

### 2. Row Level Security (RLS) Strategy
- RLS enabled on **100% of exposed public tables**.
- Service-role key is strictly isolated to server-only modules (`src/lib/supabase/admin.ts`) and never bundled into client-side JavaScript.
- Policies enforce:
  - `anon` can only `SELECT` from `rooms` where `is_active = true` and `visibility = 'public'`.
  - `authenticated` can only `SELECT` their own `profiles`, own `booking_requests`, and public status transitions.
  - Reviewer internal notes (`verification_notes_internal`, `internal_note`) are filtered out at the RLS level or service boundary for non-reviewers.
  - Storage buckets (`org-verification-docs`, `application-templates`, `generated-applications`) are strictly private. Access is mediated via server-generated, short-lived signed URLs (e.g., 60-second expiration).

---

## 6. Implementation Phases & Dependencies

```mermaid
graph TD
    P0[Phase 0: Project Setup & Backend Foundation]
    P1[Phase 1: Identity, Auth, Profiles & Org Verification]
    P2[Phase 2: Room Inventory, Booking Engine, Workflows & PDF]
    P3[Phase 3: Hardening, RUET Validation, Deployment & Handover]
    
    P0 -->|Gate: Setup & Migration Approval| P1
    P1 -->|Gate: Auth & Org Security Approval| P2
    P2 -->|Gate: Booking & Workflow Approval| P3
```

### Dependency Chain
1. **Phase 1 depends on Phase 0:** Cannot build registration, login, or org verification without the Next.js scaffold, Supabase client/server SSR wrappers, database migrations, and RLS test harnesses.
2. **Phase 2 depends on Phase 1:** Room booking requires authenticated profiles, dual-mode selection, and verified organization membership checks.
3. **Phase 3 depends on Phase 2:** System hardening, official template validation, and production handover require a fully functioning, end-to-end integrated application.

---

## 7. Existing Code & Repository Inspection

### Findings
- **Workspace Directory:** `g:/ruet_room_reservation`
- **Git Repository:** Not initialized (`fatal: not a git repository`).
- **Files Present:** Only `docs/` containing the 8 specification files.
- **Node.js Environment:** Node.js v20+ and npm are installed in `C:\Program Files\nodejs\`.
- **Pre-existing Application Code:** **None.**
- **Impact & Assessment:** Zero legacy technical debt, no conflicting MongoDB/Mongoose code, and no outdated dependencies. The project starts from a completely pristine foundation.

---

## 8. Missing Information, Conflicting Requirements & Technical Risks

### Items Requiring Administrative Clarification

#### 1. Official RUET Email Domain & Format
- **Documentation Note:** `ruet-research.md` states RUET student email domains (e.g., `@ruet.ac.bd` vs `@student.ruet.ac.bd`) and student roll patterns are not publicly verified.
- **Architectural Solution:** Implement an email domain configuration table/setting in the database. During development, allow standard validation while enforcing configurable domain whitelists for production.

#### 2. Institutional Student Verification Integration
- **Documentation Note:** RUET has an online portal, but no public SSO/API contract exists for this project.
- **Architectural Solution:** Maintain `institutional_status` as an explicit manual or admin-reviewed state. Do not show a misleading "Verified RUET Student" badge based solely on email confirmation.

#### 3. Real Room Directory & Central Booking Authority
- **Documentation Note:** No verified public inventory of all classrooms, labs, and capacities exists. Furthermore, DSW's role in verifying all student clubs is a public candidate, not a confirmed institutional policy.
- **Architectural Solution:** Pre-seed only the 4 faculties and 18 departments as draft candidates (`needs_admin_review = true`). Keep all rooms disabled (`booking_enabled = false`) until an administrator confirms inventory, capacities, and approver workflows.

#### 4. Official Application Document Templates
- **Documentation Note:** Official application forms have not yet been provided.
- **Architectural Solution:** Build a dynamic template rendering engine supporting versioned field mapping. Store template metadata in `application_templates` and maintain immutable snapshots of generated PDFs.

### Technical Risks & Mitigation
| Technical Risk | Impact | Architectural Mitigation |
| :--- | :--- | :--- |
| **Race Conditions in Room Booking** | Double-booking the same room for overlapping intervals during concurrent approvals. | PostgreSQL GiST exclusion constraint (`tstzrange` overlap check) on `confirmed_bookings`, combined with database-level row locking (`FOR UPDATE`) in a transactional approval RPC function. |
| **Private Document Data Leakage** | Students viewing other clubs' recognition letters or internal reviewer comments. | Private Supabase Storage buckets, strict path partitioning (`org_id/document_id`), and RLS preventing direct reads. All downloads use server-generated, time-limited signed URLs. |
| **Unauthorized Organization Representation** | A student claiming to represent a club simply by picking its name in a dropdown. | Server-side validation requiring an active `organization_memberships` record with `can_apply_for_bookings = true` and `organizations.verification_status = 'verified'`. Client dropdown values are never trusted. |

---

## 9. Detailed Task Checklists by Phase

### Phase 0: Project Setup & Backend Foundation Checklist
- [ ] Initialize Git repository with proper `.gitignore` (ignoring `.env*`, build artifacts, and node_modules).
- [ ] Initialize Next.js 14/15 App Router project with TypeScript strict mode.
- [ ] Configure Tailwind CSS, shadcn/ui components foundation, and Lucide icons.
- [ ] Install dependencies: `@supabase/ssr`, `@supabase/supabase-js`, `zod`, `react-hook-form`, `date-fns`, `date-fns-tz`.
- [ ] Configure `.env.example` with clear placeholders (no real secrets committed).
- [ ] Implement Supabase client factories: `browserClient`, `serverClient`, and server-only `adminClient`.
- [ ] Write SQL migration 001: core academic tables (`faculties`, `departments`, `facility_units`).
- [ ] Write SQL migration 002: identity, profiles, roles, and permissions.
- [ ] Write SQL migration 003: organizations, documents, memberships, and reviews.
- [ ] Write SQL migration 004: rooms, facility catalog, room facilities, availability, and blocks.
- [ ] Write SQL migration 005: approval workflows, steps, booking requests, actions, confirmed bookings, and exclusion constraints.
- [ ] Write SQL migration 006: application templates, documents, notifications, and audit logs.
- [ ] Write SQL migration 007: RLS policies and table grants for all tables.
- [ ] Generate TypeScript database types (`src/types/database.types.ts`) from schema.
- [ ] Create seed script with official RUET faculties and 18 departments marked `needs_admin_review = true`.
- [ ] Implement shared backend utilities: error handler, API response wrappers, and health check endpoint (`/api/health`).
- [ ] Configure Vitest and write smoke tests for environment validation and RLS policies.
- [ ] Produce `docs/phase-reports/phase-0-report.md`.

### Phase 1: Identity, Auth, Profiles & Organization Verification Checklist
- [ ] Build responsive authentication UI: Login, Sign Up, Email Confirmation Pending, Forgot/Reset Password, and Callback routes.
- [ ] Implement idempotent profile creation trigger upon Supabase Auth user confirmation.
- [ ] Implement user profile management page showing Email Confirmed vs Institutional Verification Pending.
- [ ] Build manual institutional verification request flow.
- [ ] Implement Super Admin secure bootstrapping script/command.
- [ ] Build Club/Organization Registration wizard (Name, Department, Committee details, private document uploads).
- [ ] Configure private Supabase Storage bucket for verification documents with signed URL access.
- [ ] Implement Reviewer Dashboard for Organization Registration with status transitions (`submitted`, `under_review`, `changes_requested`, `verified`, `rejected`, `suspended`).
- [ ] Build Verified Club Directory and Membership Request submission flow.
- [ ] Build Organization Admin Membership Management panel (approve members, revoke members).
- [ ] Build Representative Booking Permission management panel (grant `can_apply_for_bookings`, set validity dates).
- [ ] Implement Booking Mode selector component (`Individual` vs `Organization`).
- [ ] Write automated tests: role escalation prevention, cross-org document isolation, self-approval prevention, and representative permission validation.
- [ ] Produce `docs/phase-reports/phase-1-report.md`.

### Phase 2: Main Room Directory, Search, Booking, Approvals & PDF Checklist
- [ ] Build Public Room Directory with responsive search, multi-filter panel, and room cards.
- [ ] Build Room Details page displaying capacity, location, categorized facilities with quantities/condition, and availability calendar.
- [ ] Build Availability Calendar component displaying real-time confirmed bookings, maintenance blocks, and buffers.
- [ ] Build Multi-step Booking Wizard with real-time validation and dual-mode support.
- [ ] Implement Server-side PDF Generator for official booking applications with version tracking and legal disclaimers.
- [ ] Build Configurable Approval Workflow Engine supporting multi-step sequential reviews.
- [ ] Implement Approver Queue and Review interface with action panel (Approve, Request Changes, Reject).
- [ ] Implement Atomic Concurrency Protection RPC preventing double-booking during final approval.
- [ ] Build Applicant Dashboard with real-time Status Timeline, comment history, and PDF download.
- [ ] Build Scoped Department Admin Dashboard (isolated strictly to department-owned rooms and requests).
- [ ] Build Scoped Central Facility Admin Dashboard (DSW / Administration).
- [ ] Build Super Admin Governance Dashboard (Room CRUD, Facility Catalog, Workflows, Templates, Audit Logs).
- [ ] Implement retryable Notification Queue for status events and decisions.
- [ ] Write end-to-end tests for individual and organization booking lifecycles, concurrency conflict rejection, and scoped isolation.
- [ ] Produce `docs/phase-reports/phase-2-report.md`.

### Phase 3: Hardening, RUET Validation, Deployment & Handover Checklist
- [ ] Compare database seeds with live RUET stakeholders; update canonical names and codes.
- [ ] Finalize official application PDF templates with validated university wording.
- [ ] Conduct comprehensive Security Audit: SQL injection, RLS leak tests, IDOR, CSRF, rate-limiting, and secret leakage.
- [ ] Optimize database indexes, search query execution plans, and calendar caching.
- [ ] Perform WCAG 2.2 AA accessibility audit, responsive testing across mobile/tablet/desktop, and theme contrast checks.
- [ ] Set up production environment configuration, migration runners, and automated backup/restore scripts.
- [ ] Write Administrator User Manual and System Handover Documentation.
- [ ] Run complete regression test suite.
- [ ] Produce `docs/phase-reports/phase-3-report.md`.

---

## 10. Testing & Acceptance Criteria

### Phase 0 Acceptance Criteria
1. Project builds cleanly with zero TypeScript or ESLint errors (`npm run build`, `npm run lint`).
2. Supabase local or remote instance connects successfully.
3. All SQL migrations execute cleanly from an empty database without errors.
4. RLS is enabled on 100% of exposed tables; test suite verifies anonymous users cannot access restricted rows.
5. Seed script runs idempotently, inserting only verified RUET faculties and 18 departments marked `needs_admin_review = true`.
6. Zero references to MongoDB or Mongoose exist in the codebase.
7. Service-role keys are provably excluded from client bundles.

### Phase 1 Acceptance Criteria
1. Full sign-up, email confirmation, login, logout, and password reset flows work end to end.
2. User profile displays email verification and institutional status as separate states.
3. Club registration wizard successfully uploads evidence to private storage; public access to raw files is blocked.
4. Reviewer can transition club status with public applicant notes and private internal logs.
5. Users can request membership; club admin can approve membership without granting booking permission.
6. Only members with explicit `can_apply_for_bookings = true` can access organization booking mode.
7. Direct API manipulation cannot bypass role or permission checks.

### Phase 2 Acceptance Criteria
1. Room directory supports faceted search (department, capacity, room type, facilities) backed by live database queries.
2. Room availability accurately reflects confirmed bookings, closures, and buffer times.
3. Booking submission captures applicant and workflow snapshots and resolves active templates.
4. Generated application PDF renders correctly and is downloadable only by authorized parties.
5. Approval engine routes requests strictly by database-configured owner units and workflow steps.
6. Simultaneous final approvals for the same room and overlapping times are safely rejected with HTTP 409 (`ROOM_TIME_CONFLICT`).
7. Department admins cannot view or mutate rooms/requests of another department.

### Phase 3 Acceptance Criteria
1. All RUET-specific data is verified or explicitly marked as awaiting institutional confirmation.
2. Complete test suite (unit, integration, RLS, and end-to-end) passes with zero failures.
3. Security checklist confirmed: no exposed secrets, strict rate limiting, verified file upload policies.
4. System documentation, admin manual, and backup/recovery guides are complete and reproducible.

---

## 11. Decisions Requiring User Approval Before Phase 0

1. **Local Development Supabase Strategy:** Confirm whether you prefer using the local **Supabase CLI** (requires Docker Desktop on your system) or a **cloud-hosted Supabase project** (using project URL and API keys in `.env.local`).
2. **Initial Super Admin Seeding:** Confirm the bootstrapping method for the initial Super Admin account (recommended: a secure server-side CLI command/script rather than public registration).
3. **Approval to Proceed:** Explicit approval to begin **Phase 0 — Project Setup and Backend Foundation**.
