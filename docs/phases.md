# Antigravity Implementation Plan — 4 Phases

## Mission

Build a production-minded Room Booking and Management System for Rajshahi University of Engineering & Technology (RUET). Follow this plan in order. Do not try to implement all phases in one unreviewed change. After each phase, run tests, report what changed, show setup instructions, and wait for the user's approval before moving to the next phase.

## Required documents

Read all files before coding:
- `README.md` — navigation and source-of-truth rules
- `details.md` — product requirements and acceptance criteria
- `ui-ux.md` — design system and interaction requirements
- `frontend.md` — pages, frontend architecture, UX states
- `backend.md` — Supabase/PostgreSQL schema, API, auth, RLS, workflow, security
- `ruet-research.md` — verified public RUET facts and data caveats

If documents conflict, use this precedence: `backend.md` for security/data behavior, `details.md` for product rules, `frontend.md` for frontend architecture, `ui-ux.md` for presentation, and this phase plan for work order. Report any conflict; do not silently invent a policy.

## Global implementation rules

1. Stack is Next.js App Router + TypeScript + Tailwind + shadcn/ui + Supabase Auth + PostgreSQL + Supabase Storage. **Do not use MongoDB/Mongoose.**
2. Use current stable compatible package versions, lockfile, ESLint, formatting, strict TypeScript, and environment validation.
3. Use Supabase SQL migrations for every schema, index, function, trigger, grant, and RLS policy. Never rely on manual-only dashboard changes.
4. Keep all secrets server-only. Never expose Supabase secret/service-role keys to the browser.
5. Treat email verification, RUET student verification, organization verification, membership, and booking permission as separate states.
6. One user account supports personal booking and organization booking. Do not require a second account for club use.
7. Backend authorization is mandatory; hiding buttons is not security. RLS and grants must be tested.
8. Room approval routing uses saved room owner/workflow references, never room-name parsing.
9. No fake RUET data. Seed only verified structural data from official sources; all room inventories, capacity, facility counts, templates, approvers, and authority mappings require admin confirmation.
10. No real booking may be enabled until required inventory, official templates, and approvers have been configured.
11. Use `Asia/Dhaka` for displayed university time; store timestamps as `timestamptz`.
12. Keep changes focused. Do not leave TODO placeholders for a phase's required features. If a real provider/credential is unavailable, implement the integration boundary and document exact setup needed.
13. Do not claim tests passed unless they were actually run. At phase end provide commands, outputs, known limitations, and changed files.

---

# Phase 0 — Project, Database, Backend Foundation, and Environment Setup

## Goal
Create a clean, runnable project foundation with Supabase/PostgreSQL connected, migrations and security structure established, and core server architecture ready. This phase is infrastructure only; do not build the complete booking UI yet.

## Tasks

### A. Inspect and plan
- Inspect the repository before changing files.
- Report framework/version, existing pages, dependencies, scripts, and any existing database/auth code.
- Preserve useful existing work; do not overwrite unrelated files.
- Create a short implementation report and map existing code to this plan.

### B. Project configuration
- Configure strict TypeScript, ESLint, formatting, shared path aliases, environment validation, and scripts for dev/build/lint/typecheck/test.
- Install compatible Supabase SSR/client packages, Zod, UI dependencies needed for future phases, and test tools.
- Add `.env.example` with placeholders only. Do not create fake real credentials.
- Add `.gitignore` entries for `.env*` except `.env.example`, generated files, test output, and local secrets.

### C. Supabase setup instructions and clients
- Implement browser and server Supabase clients following the current official Next.js SSR documentation.
- Add a separate server-only admin client only if truly needed. Guard imports so it cannot enter a client bundle.
- Document how the developer creates a Supabase project, obtains URL/publishable key, sets redirect URLs, configures email confirmation, and configures private Storage buckets.
- Do not disable email confirmation as a shortcut.

### D. PostgreSQL schema and migrations
- Add migrations for faculties, departments, facility units, profiles, organizations, organization verification documents/reviews, organization memberships, role assignments, rooms, facility catalog, room facilities, availability rules, room blocks, approval workflows/steps, application templates, booking requests, approval actions/history, confirmed bookings, application documents, notifications, and audit logs.
- Add foreign keys, uniqueness, check constraints, useful indexes, timestamps, and status constraints as specified in `backend.md`.
- Add RLS and explicit grants for every exposed table. Private documents must not be publicly accessible.
- Add database functions/constraints required for safe booking conflict protection; test migrations from an empty database.
- Generate TypeScript database types from the schema and commit them.
- Add a repeatable seed script with verified RUET faculty/department candidates only. Clearly mark seeded entries as requiring admin review where names differ across official pages. Do not invent room inventory, approvers, room capacity, official forms, or committee lists.

### E. Backend foundation
- Add shared error format, request validation helpers, authorization helpers, audit logging interface, storage helper, and email notification interface.
- Add health/config check endpoint that reveals no secrets.
- Add consistent API response/error types.

### F. Test foundation
- Unit-test environment validation and authorization helper behavior.
- Add RLS tests for public vs private data and a migration smoke test.
- Run lint, typecheck, tests, and production build.

## Phase 0 acceptance criteria

- A new developer can follow README setup instructions to run the app locally.
- Supabase connection works using configured environment variables.
- Migrations build schema from empty database reproducibly.
- No MongoDB/Mongoose references remain in application code or dependencies unless found in pre-existing unrelated code and explicitly justified.
- RLS is enabled for exposed tables and tested; service keys are not client-exposed.
- Database types, seed data, `.env.example`, and setup documentation exist.
- Lint, typecheck, tests, and build pass, or failures are clearly reported with exact cause.

## Phase 0 deliverable

Working project foundation, SQL migrations, safe Supabase clients, types, reviewed seed candidates, test foundation, and a setup report. Stop and ask for approval before Phase 1.

---

# Phase 1 — All Registration, Login, Authentication, Profile, and Organization Verification

## Goal
Complete all identity and access flows end to end: frontend, backend, database, Storage permissions, and tests. Do not begin the full room-booking feature set until these flows are secure.

## Tasks

### A. Individual account
- Build sign-up with full name, university email, password, user category, and optional identifier only where needed.
- Normalize email and enforce the university email policy only after the correct official RUET domains/pattern are confirmed. If not confirmed, keep the allowed-domain policy configurable and clearly mark it unconfigured.
- Implement confirmation-pending, email confirmation callback, resend confirmation, login, logout, forgot/reset password, expired session, and access-denied pages.
- Create/reconcile the profile row safely and idempotently.
- Build profile page showing email-confirmed state separately from institutional/student verification status.
- If there is no official student-status integration, provide a configurable manual review process; do not claim that a university email alone proves current enrollment.

### B. Roles and authorization foundation
- Add server-side permission checks and scoped role assignments.
- Do not let users edit their own roles, institutional status, organization verification status, or booking permission.
- Create initial Super Admin setup procedure that does not rely on a public sign-up option. Document a secure one-time seed/invite process and force configuration of the first admin.
- Test unauthorized access through direct API requests, not just UI.

### C. New club/organization registration
- Build registration wizard with organization name/type, department affiliation, description, official contact if available, applicant's claimed role, current committee/authorized contact, and evidence uploads.
- Store uploaded evidence in a private Supabase Storage bucket. Validate MIME type, file size, path, and permissions on the server.
- Create review statuses: submitted, under review, changes requested, verified, rejected, suspended.
- Build applicant status tracker and reviewer dashboard with public comments vs internal notes.
- Make verification authority configurable by organization type and department. Suggested authority mapping must be reviewed by RUET before production; do not hardcode an unconfirmed DSW-only process.
- Require reviewer identity, timestamp, decision reason, and audit log for status changes.
- Prevent applicants from verifying their own club by default.

### D. Join club and representative permissions
- Build verified club directory and membership request flow.
- Authorized organization admin/reviewer can approve/decline/revoke membership within scope.
- Keep membership active status separate from `can_apply_for_bookings`.
- Add an explicit action to grant/revoke booking representative permission with validity dates and audit history.
- Provide a committee renewal path: expire old representative permissions and grant new ones without deleting history.
- Ensure normal membership never automatically gives booking rights.

### E. One account, multiple booking modes
- Add account navigation/profile state that supports both individual use and organization membership.
- Implement a booking-mode component for future use: individual vs organization. Individual mode is always available to an eligible signed-in user; organization mode lists only server-authorized clubs.
- If no authorized club exists, link to join/register and explain requirements. Do not start the full room booking flow yet.

### F. Security and tests
- Test email confirmation required, password reset, session behavior, profile ownership, role escalation, private file access, organization verification review, self-approval denial, membership approval, representative permission expiry/revocation, and personal account access.
- Verify user A cannot access user B's private files, club documents, internal review notes, or membership data outside their scope.
- Verify a verified club with a normal member does not enable organization booking permission.

## Phase 1 acceptance criteria

- Signup/login/email confirmation/reset/logout work end to end.
- Profile and institutional verification are clearly separate.
- A user can submit a club registration and track review state.
- A reviewer can request changes, approve, reject, or suspend within their configured authority.
- A verified organization and its representative are verified separately.
- Users can request membership in an existing club.
- Only an active, authorized booking representative receives organization booking eligibility.
- Individual mode remains available regardless of club membership.
- All role/permission checks are enforced server-side and tested.

## Phase 1 deliverable

Complete registration/auth/organization identity feature with frontend, backend, migrations if needed, RLS/Storage policies, tests, screenshots or short walkthrough, and a phase report. Stop and ask for approval before Phase 2.

---

# Phase 2 — Main Room Directory, Search, Booking, Approvals, Admin UI, and Database Integration

## Goal
Build the main system end to end with real database-backed data and all primary room-booking features.

## Tasks

### A. Room discovery
- Build public home, room search, filter panel, room cards, room detail pages, facility inventory/quantities, location/building/floor, capacity, policies, and availability calendar.
- Filters: name/code, faculty/department/owner, room type, capacity, facilities, date/time, active status, and central vs departmental facility.
- Public pages expose only approved public fields.
- Empty, loading, error, unavailable, maintenance, and permission states are required.

### B. Room and facility administration
- Super Admin manages faculties, departments, facility units, room types, rooms, facility catalog, per-room quantities/condition, schedules, maintenance blocks, and booking rules.
- Department admins manage only rooms/facilities owned by their assigned department/unit.
- Central facility admins manage only assigned central facilities.
- Room owner and approval workflow must be configured by IDs, never inferred from name.
- Add import/export for room inventory and an admin review step before imported rooms become bookable.

### C. Booking request wizard
- Start with booking mode: individual or on behalf of an authorized organization.
- Select room, date/time, event title, purpose, attendees, required setup/facilities, and supporting documents as configured.
- Validate client-side for usability and server-side for truth.
- Show official application template preview where applicable; generate the application PDF from the correct active official template.
- Clearly state that submission/application PDF is not approval.

### D. Workflow and approval
- Implement configurable workflows and ordered approval steps by room owner/facility unit.
- Build approver queue, request detail, decision actions, return-for-changes, resubmission, rejection reason, final approval, cancellation, and status timeline.
- Snapshot workflow version, room owner, organization identity, applicant data, and template version at submission.
- Final approval must atomically re-check time conflicts, blocks, and booking rules before confirming.
- Prevent overlapping confirmed bookings at database level. Test simultaneous approval attempts.

### E. Applicant dashboard and documents
- Dashboard for drafts, submitted requests, action required, approved/upcoming, rejected, cancelled, and completed bookings.
- Request detail page with timeline, current step, public comments, decision reason, documents, and permitted actions.
- Private PDF/document downloads with authorization checks.
- Notifications for submissions, review changes, decisions, and reminders.

### F. Admin and reports
- Super Admin dashboards for users, role assignments, organizations, approvals, rooms, facilities, templates, workflows, audit logs, and reports.
- Department and central dashboards are strictly scoped.
- Provide operational reports: room usage, bookings by unit/period, cancellations, utilization, pending approvals, and conflict attempts. Protect personal data.

### G. UI quality
- Implement polished responsive UI, light/dark theme, keyboard navigation, accessible labels, loading skeletons, clear status chips, and consistent forms/tables.
- Keep English-first UI with structure that can support Bangla localization later if requested. Do not hardcode official RUET brand colors without confirmation.

### H. Tests
- End-to-end test full flow: student login → room search → individual request → approval → confirmed booking → PDF download.
- Test organization flow: verified club + authorized rep → organization booking; reject normal member; reject unverified/suspended club.
- Test department isolation, workflow routing, RLS, PDF access, timezones, maintenance blocks, cancellation, resubmission, and concurrent conflict prevention.

## Phase 2 acceptance criteria

- Room inventory is database-driven, not hardcoded in page components.
- Search and availability work with real Postgres data.
- Personal and organization bookings use one account but distinct authorization paths.
- Approval routes follow configured room owner/workflow.
- Overlapping confirmed bookings cannot occur, including under concurrent requests.
- Correct official template version is used and prior generated documents remain traceable.
- Admins cannot cross department/facility boundaries.
- End-to-end critical booking flows pass.

## Phase 2 deliverable

Main usable room booking product with role-scoped dashboards, database-backed data, approval workflows, PDF generation, notifications, and test report. Stop and ask for approval before Phase 3.

---

# Phase 3 — Remaining Features, Hardening, RUET Data Validation, Deployment, and Handover

## Goal
Finish remaining quality features, confirm real RUET configuration, harden security/reliability, and prepare for deployment and handover.

## Tasks

### A. RUET data validation and configuration
- Compare seed directory against current official RUET pages and have an authorized RUET administrator confirm exact names/codes and which facilities are bookable.
- Import verified room inventory with owner unit, capacity, facilities and quantities, accessibility, schedules, blackout dates, and booking policy.
- Configure actual approval authorities/workflows with RUET confirmation; DSW is a possible central event-logistics authority based on public information, not a universal assumption.
- Collect and upload official application templates; map fields, approve template versions, and test generated PDFs against the source form.
- Configure confirmed university email domains, institutional verification method, email sender, support contact, retention policy, and public privacy notices.

### B. Operational quality
- Improve email notification retry/monitoring, idempotency, audit reporting, admin exports, and error observability.
- Add user-facing notification preferences if appropriate.
- Add cancellation/rescheduling policy paths, booking reminders, and optional calendar export/ICS if required.
- Add accessibility audit, responsive QA, keyboard/screen-reader review, and light/dark theme checks.
- Review performance for room search, calendar queries, admin tables, and large file uploads.

### C. Security review
- Review every API route for authentication, authorization, input validation, rate limits, and safe errors.
- Review every RLS policy and table grant; test both allowed and denied operations.
- Verify private Storage policies and signed URLs.
- Confirm secrets are not in Git history, browser bundles, logs, or error responses.
- Review account enumeration, brute force/rate limiting, CSRF/session behavior, XSS, file upload security, IDOR, privilege escalation, and audit log integrity.
- Verify backups/restore procedure and incident response contact/process.

### D. Deployment
- Prepare production environment variables and Supabase project separation for development/staging/production.
- Apply migrations in a controlled order; run smoke tests after deploy.
- Configure auth redirect URLs, email templates/provider, private Storage buckets, domain/HTTPS, logging, backups, and monitoring.
- Create a release checklist and rollback plan.
- Keep production booking disabled until RUET-approved room inventory, approvers, official forms, and policies are loaded.

### E. Documentation and handover
- Update README with local setup, environment variables, Supabase setup, migrations, seed procedure, test commands, deployment, backups, and troubleshooting.
- Provide admin guide: add room, configure owner/workflow, upload official template, verify organization, approve membership, grant representative permission, handle booking, and manage a committee change.
- Provide test summary, known limitations, outstanding RUET decisions, data import template, and screenshots/demo walkthrough.

## Phase 3 acceptance criteria

- RUET-specific configuration is validated or explicitly flagged as awaiting institutional approval.
- No invented room inventory, approval authority, or official form is active in production.
- Security, RLS, Storage, booking concurrency, and permission regression tests pass.
- Production setup and rollback instructions are complete.
- Documentation enables another developer/admin to operate the system.
- Final report lists implemented features, test results, environment setup, outstanding dependencies, and exact deployment steps.

## Phase 3 deliverable

Release-ready implementation and handover pack. Do not represent the system as officially approved by RUET unless RUET has actually approved it.

---

## Phase completion report template

At the end of every phase, provide:
1. Summary of completed work.
2. Files created/changed.
3. Database migrations and policies added.
4. Commands run and actual test/build results.
5. Manual setup still required.
6. Security considerations and known limitations.
7. Acceptance criteria checklist.
8. A concise question asking whether to proceed to the next phase.
