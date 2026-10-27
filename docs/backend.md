# Backend Specification — Supabase + PostgreSQL

## 1. Purpose and non-negotiable architecture

Build the backend for RUET's University Room Booking and Management System with **Next.js App Router + TypeScript + Supabase Auth + PostgreSQL + Supabase Storage**. PostgreSQL is the source of truth for rooms, permissions, memberships, booking requests, workflow steps, approvals, availability, audit events, and document metadata.

Use SQL migrations committed to the repository. Do not rely on manual dashboard-only schema changes. Use UUID primary keys, foreign keys, unique/check constraints, transactions, and database indexes. Do not use MongoDB, Mongoose, or a second database.

Supabase Auth proves control of an email/account; it does not prove that a user is a current RUET student, club officer, or authorized booking representative. Those are separate verification/authorization states stored in application tables.

## 2. Backend stack

- Next.js Route Handlers with TypeScript, running on Node.js where required for PDF/file processing.
- Supabase Auth for email/password, email confirmation, password reset, session refresh, and logout.
- `@supabase/ssr` for cookie-based server-side sessions in Next.js; follow the current official Supabase Next.js guide.
- PostgreSQL in Supabase as the primary database.
- Supabase Storage private buckets for club proof documents, official templates, generated applications, and private attachments.
- Zod for request and environment validation.
- SQL migrations for schema, constraints, indexes, RLS policies, functions, and triggers.
- Server-side PDF generation from university-supplied templates. Never invent official application wording.
- Email notifications for confirmation, status changes, corrections, decisions, and booking reminders; make sending retryable.
- Vitest for unit/integration tests and Playwright for end-to-end tests; use Supabase local development/CLI where practical.

Suggested structure:

```text
src/
  app/api/
    profile/ route groups for auth callbacks, departments, organizations,
    memberships, rooms, facilities, availability, booking-requests,
    approvals, templates, documents, notifications, reports, admin
  app/auth/confirm/route.ts
  lib/supabase/client.ts
  lib/supabase/server.ts
  lib/supabase/admin.ts        # server-only; service role never reaches browser
  server/auth/
  server/permissions/
  server/services/
  server/validators/
  server/pdf/
  server/storage/
  server/email/
  types/database.types.ts
supabase/
  migrations/
  seed.sql
  tests/
```

Keep API route handlers thin: parse input, validate, authenticate, authorize, call a service, and return a consistent response. Business logic belongs in service functions and database constraints/RPC functions where atomicity matters.

## 3. Authentication and profile lifecycle

### 3.1 Account registration

1. User enters full name, university email, password, student/staff category, and any required identifier. Do not ask for unnecessary sensitive data.
2. Normalize email to lowercase and trim whitespace. Apply the configured RUET email-domain policy only after the university confirms the correct domains. Never guess the official student email pattern.
3. Create the Supabase Auth account with email confirmation enabled.
4. Show a confirmation-pending screen; do not treat the user as email verified until Supabase Auth confirms it.
5. Handle the confirmation callback at a server route using the current Supabase SSR pattern and establish a secure session.
6. Create or reconcile the application `profiles` row idempotently. If a database trigger creates it, make the trigger safe and test failure/retry cases.
7. If RUET student status cannot be checked through an official integration, set `institutional_status='unverified'` and offer a separate review process. Do not label a user a verified student based only on a display name or uploaded screenshot.

### 3.2 Login and account security

- Login, logout, email confirmation, password reset, expired-session handling, and re-send-confirmation flow.
- Use secure, HttpOnly, SameSite cookies through supported SSR integration; do not manually store long-lived tokens in localStorage.
- Rate-limit sign-up, login, password reset, confirmation resend, organization submissions, and document uploads.
- Use a generic response for login/reset to avoid revealing whether an email exists.
- Never store passwords in application tables.
- Require recent authentication for sensitive actions where appropriate.
- Keep auth secrets and Supabase service-role/secret keys server-only. Never prefix them with `NEXT_PUBLIC_`.
- Do not trust role claims placed in user-editable metadata. Authorization must be checked against trusted database records.

## 4. PostgreSQL data model

Use UUID primary keys and `timestamptz` for timestamps. Include `created_at`, `updated_at`, and actor IDs where appropriate. Prefer explicit foreign keys and normalized tables; use JSONB only for genuinely variable configuration or immutable snapshots, not as a replacement for relationships.

### 4.1 `profiles`

- `id uuid primary key references auth.users(id) on delete cascade`
- `full_name text not null`
- `email_normalized text not null unique`
- `student_or_staff_id text null` (restricted access; unique only when policy confirms this is reliable)
- `user_category text check in ('student','faculty','staff','other')`
- `department_id uuid null references departments(id)`
- `institutional_status text check in ('unverified','pending','verified','rejected','suspended')`
- `institutional_verified_at timestamptz null`, `institutional_verified_by uuid null references profiles(id)`
- `avatar_path text null`, `created_at`, `updated_at`

Keep `auth.users` as the authentication identity source. Never copy a password into `profiles`.

### 4.2 `faculties` and `departments`

- `faculties`: `id`, `name`, `code unique`, `is_active`, timestamps.
- `departments`: `id`, `faculty_id`, `name`, `code unique`, `official_website_url nullable`, `is_active`, timestamps.

Seed department names/codes from official RUET public pages, but make them editable by Super Admin because website lists, names, and administrative structures can change. Do not seed room names or claim a complete room inventory without an authoritative source.

### 4.3 `facility_units`

Represents central or departmental facility-owning units: `id`, `name`, `unit_type` (`department`,`central`,`office`,`other`), optional `department_id`, active status, timestamps. Examples such as DSW or a department are configuration examples; the actual responsible office and approvers must be confirmed by RUET.

### 4.4 `organizations`

- `id`, `name`, `slug unique`, `organization_type` (`department_club`,`central_club`,`university_society`,`student_team`,`department_unit`,`other`)
- `department_id nullable`, `description`, `official_contact_email nullable`, `website_url nullable`
- `verification_status` (`draft`,`submitted`,`under_review`,`changes_requested`,`verified`,`rejected`,`suspended`)
- `verification_authority_unit_id nullable references facility_units(id)`
- `submitted_by references profiles(id)`, `verified_by references profiles(id) nullable`, `verified_at nullable`
- `verification_notes_internal nullable`, `rejection_reason nullable`, `current_committee_valid_from nullable`, `current_committee_valid_until nullable`
- timestamps.

Only the server-side workflow can set `verified`, `verified_by`, or `verified_at`. An organization is not bookable while unverified, suspended, or rejected.

### 4.5 `organization_verification_documents`

- `id`, `organization_id`, `uploaded_by`, `document_type` (`recognition_letter`,`committee_list`,`advisor_endorsement`,`authorization_letter`,`other`), `storage_path`, `original_filename`, `mime_type`, `size_bytes`, `review_status`, `reviewed_by`, `reviewed_at`, `review_note`, timestamps.
- Store files in a private Storage bucket. Validate extension, MIME type, size, and authorization server-side. Never expose permanent public URLs for sensitive documents.

### 4.6 `organization_memberships`

This is essential and separate from the user profile.

- `id`, `organization_id references organizations(id)`, `user_id references profiles(id)`
- `membership_status` (`requested`,`active`,`declined`,`revoked`,`expired`)
- `organization_role` (`member`,`president`,`general_secretary`,`advisor`,`booking_representative`,`organization_admin`,`other`)
- `can_apply_for_bookings boolean not null default false`
- `valid_from`, `valid_until`, `requested_at`, `decided_at`, `decided_by`, `evidence_document_id nullable`, `notes`, timestamps
- Prevent duplicate active memberships for the same user/organization using a suitable unique constraint or partial unique index.

Membership and booking permission are separate facts. A normal member must not gain booking authority automatically. The backend must check organization verified status, active membership dates/status, and `can_apply_for_bookings=true` at every organization booking submission and any privileged organization action.

### 4.7 `organization_registration_reviews`

Track review events: `id`, `organization_id`, `reviewer_id`, `action` (`submitted`,`assigned`,`under_review`,`changes_requested`,`verified`,`rejected`,`suspended`,`reinstated`), `public_note`, `internal_note`, `created_at`. Applicants see appropriate public notes only; internal notes are restricted.

### 4.8 `role_assignments`

- `id`, `user_id`, `role_key`, optional `scope_type` (`global`,`department`,`facility_unit`,`organization`), optional `scope_id`, `granted_by`, `valid_from`, `valid_until`, `revoked_at`, timestamps.
- Roles include `super_admin`, `department_admin`, `facility_admin`, `approver`, `organization_admin`, `booking_representative`, and `auditor`. Scope is mandatory for non-global roles. A role is valid only while not revoked and within its validity dates.
- Do not give ordinary users admin roles through profile edits or client-supplied payloads.

### 4.9 `rooms`

- `id`, `room_code unique`, `name`, `description`, `room_type`, `building`, `floor`, optional `map_location`, `capacity integer check > 0`
- `owner_unit_id references facility_units(id) not null`
- `approval_workflow_id references approval_workflows(id) nullable`
- `is_active`, `visibility`, `booking_enabled`, `min_duration_minutes`, `max_duration_minutes`, `buffer_before_minutes`, `buffer_after_minutes`, `advance_booking_days`, `cancellation_policy`, timestamps.
- Room owner and workflow are explicit foreign keys. Never route approval based on parsing the room name or code.

### 4.10 `facility_catalog` and `room_facilities`

- `facility_catalog`: `id`, `name`, `category`, `unit_label`, `is_active`.
- `room_facilities`: `id`, `room_id`, `facility_id`, `quantity integer check >= 0`, `notes`, `condition_status`, `last_verified_at`, `verified_by`; unique `(room_id, facility_id)`.
- Example catalog entries: AC, projector, smart board, TV/display, sound system, microphone, seats, tables, whiteboard, power outlets, accessible access. Treat these as starter suggestions, not claims that every RUET room has them.

### 4.11 `room_availability_rules`, `room_blocks`

Availability rules support weekly schedules, special dates, holidays, maintenance, and owner-configured restrictions. `room_blocks` records maintenance, exams, university events, and manual blocks with start/end `timestamptz`, reason, creator, and status. Block overlap checks must be atomic with booking confirmation.

### 4.12 `approval_workflows` and `approval_workflow_steps`

- `approval_workflows`: `id`, `name`, `owner_unit_id`, `is_active`, `version`, effective dates, timestamps.
- `approval_workflow_steps`: `id`, `workflow_id`, `step_order`, `approver_role_key` or explicit approver/scope, `required_approval_count`, `can_return_for_changes`, `can_reject`, `is_active`.
- Workflow version is snapshotted on a booking request. Updating a workflow must not silently rewrite in-flight requests.

### 4.13 `application_templates`

`id`, `name`, `owner_unit_id`, `workflow_id nullable`, `version`, `template_storage_path`, `mime_type`, `is_active`, `effective_from`, `effective_until`, `uploaded_by`, `approved_by`, timestamps. Only an authorized administrator may activate a template. The university supplies the official form; do not invent official wording.

### 4.14 `booking_requests`

- `id`, `request_code unique`, `applicant_user_id references profiles(id)`
- `booking_mode` (`individual`,`organization`), `organization_id nullable references organizations(id)`
- `room_id`, `event_title`, `purpose`, `expected_attendees`, `start_at`, `end_at`, `setup_notes`, `applicant_contact_snapshot jsonb`
- `status` (`draft`,`submitted`,`under_review`,`changes_requested`,`approved`,`rejected`,`cancelled`,`completed`)
- `workflow_snapshot jsonb`, `room_owner_snapshot jsonb`, `organization_snapshot jsonb nullable`
- `current_step_order`, `submitted_at`, `final_decided_at`, `final_decided_by`, `final_decision_note`, timestamps.
- Validate `end_at > start_at`, reasonable duration, room policy, required documents, and authorization on the server.
- If booking mode is `individual`, `organization_id` must be null. If `organization`, organization must be verified and representative authorized at submission.

### 4.15 `approval_actions` and `booking_status_history`

Record every action with request, step, actor, action, decision, public comment, internal note, timestamp, and any relevant immutable snapshot. Users must not edit status history. Public-facing history must not reveal internal-only notes.

### 4.16 `confirmed_bookings`

Store confirmed intervals with `room_id`, `booking_request_id unique`, `start_at`, `end_at`, status, and timestamps. Use PostgreSQL range/exclusion constraints or a transactional database function to prevent overlapping confirmed intervals for the same room. A simple frontend availability check is not sufficient. Include any room buffer in conflict calculation.

### 4.17 `application_documents`, `notifications`, `audit_logs`

- `application_documents`: request, template ID/version snapshot, storage path, generated file hash, generated by, generated at, document type, and version. Preserve old generated PDFs when a template changes.
- `notifications`: recipient, channel, template key, payload, status, attempt count, next retry, sent time, failure reason.
- `audit_logs`: actor, action, entity type/id, timestamp, request ID/correlation ID, safe before/after snapshots, IP/user-agent only when policy permits. Never log passwords, tokens, secret keys, or full sensitive documents.

## 5. Data integrity, migrations, and indexes

- Use `supabase/migrations/*.sql` as the only canonical schema history.
- Generate and commit TypeScript database types from the current schema.
- Add unique indexes for normalized emails, room codes, organization slugs, request codes, and relevant membership constraints.
- Add indexes for foreign keys and frequent filters: room owner/type/capacity, room facilities, booking room/time/status, applicant/time, organization/status, membership `(user_id, organization_id, status)`, workflow step order, audit entity/time.
- Use check constraints for positive capacity, valid time ranges, valid quantities, and booking-mode consistency.
- Use transaction-safe RPC/service logic for final approval + conflict checking + confirmed-booking insertion. Avoid race conditions.
- Store timestamps as `timestamptz`; display in the configured RUET timezone (`Asia/Dhaka`) while storing absolute instants.

## 6. Authorization and Row Level Security

Enable RLS on every table reachable through the Supabase Data API. Review table grants as well as policies. Write tests for allow and deny cases. Do not expose service-role/secret keys in browser code; those keys bypass RLS and must remain server-only.

Recommended access policy outline:

- Public visitors: read only published/active room data and public facility catalog; no private room notes, uploaded documents, user data, or internal approval information.
- Signed-in users: read/update only allowed profile fields on their own profile.
- Applicants: read their own booking requests and public status history; create requests only through validated server/service path; cannot set status, approver, final decision, or organization authorization fields.
- Organization members: view organization data appropriate to membership and view their own membership request/status. Only scoped organization admins can manage members within policy.
- Department admins: manage only rooms and requests owned by their assigned department/unit. A department admin cannot access another department merely by changing an ID in the URL.
- Facility admins and approvers: access only the units/workflow steps assigned to them.
- Super admins: global access through server-authorized operations and tightly controlled admin roles.
- Private Storage: use authenticated access and path/object policies; files are not public by default.

Use a centralized server authorization service for business decisions and RLS as defense in depth. Do not rely only on hidden UI buttons. Avoid trusting user-editable `user_metadata` for roles. Where server code uses an admin client, it must perform explicit authorization before each operation and return only the minimum required data.

## 7. Organization registration and verification flow

### 7.1 Register an organization

An email-confirmed account can submit a club registration request. Form fields: name, organization type, description, associated department if applicable, official contact email/site if available, applicant's claimed role, current president/general secretary (where applicable), faculty adviser/authorized contact if applicable, current committee list or recognition/authorization evidence, and a statement that information is accurate.

The submitting user becomes `proposed_representative`, not automatically a verified officer or booking representative. Uploaded evidence is stored privately. Submission creates a review record and notifies the configured verification authority.

### 7.2 Select the verification authority

Authority is configured in the database, not hardcoded. Suggested defaults to be confirmed by RUET:
- Departmental club/team: authorized department authority.
- Central or university-wide club: authority designated by RUET, potentially DSW or another office as officially confirmed.
- Department/unit profile: Super Admin or the authorized university administrator.

RUET's public DSW page describes support for student clubs and allocation of auditorium, cafeteria, central field, and other logistics. Treat this as evidence that DSW is relevant to central event logistics, not proof that DSW is the sole verifier for every club or room. Final approval mapping must be confirmed by RUET.

### 7.3 Review states

`submitted -> under_review -> verified | changes_requested | rejected`. A verified organization may later become `suspended`. Require a reason for changes, rejection, or suspension. Record reviewer, timestamps, notes, and document decisions. Only authorized reviewers can transition status.

### 7.4 Verify the person separately

After organization verification, review the applicant's current committee position/authorization. Approve their membership record and grant `can_apply_for_bookings=true` only if the authority explicitly authorizes it. Do not infer permission from a claimed title. Support validity dates and revocation when committee terms change.

### 7.5 Join an existing club

A user can request membership in a verified organization. The request remains `requested` until an authorized organization admin or designated authority approves it. Normal membership does not automatically grant booking permission. Organization admins can add/remove members only within their scope; membership changes are audited.

### 7.6 One account, multiple booking modes

A student has one personal account. In the booking wizard, they select `Myself (individual)` or `On behalf of an organization`. Personal booking remains available even if the user has no club membership. The organization picker shows only verified organizations for which the current user has active membership and explicit booking permission. The server repeats all checks at submission.

### 7.7 Membership and committee renewal

Support expiration/revocation of representative permissions. When a new committee is approved, update the validity of prior representative permissions, preserve history, and grant new permissions. Do not require re-verification of the organization every time its committee changes unless RUET policy requires it.

## 8. Approval routing and booking lifecycle

- Resolve approval workflow through `rooms.owner_unit_id` and the room's configured workflow ID. Never parse room names to infer department.
- At submission, snapshot room owner, workflow version, relevant organization identity, applicant identity, and template version.
- Submission is not confirmation. Final approval must atomically check room availability, room blocks, booking policies, and overlapping confirmed bookings.
- A reviewer may approve, reject, or return for changes only if assigned to the current step and scope.
- If changes are requested, applicant edits allowed fields and resubmits; preserve history and show a new event in the timeline.
- On final rejection, require a public reason. On final approval, create the confirmed booking atomically and notify all relevant parties.
- Cancellation and rescheduling use policy-driven workflows and must not delete audit history.

## 9. Availability and concurrency protection

Availability queries may show tentative request indicators only if university policy allows. Pending requests are not automatically confirmed; if temporary holds are required, implement explicit expiring holds with a scheduled cleanup and clear UI label.

Use a PostgreSQL exclusion constraint on room/time range for confirmed bookings when possible, for example with a `tstzrange(start_at, end_at, '[)')` expression and `btree_gist`; alternatively, use a single transaction-safe database function that locks the room row, checks overlapping bookings/blocks, and inserts confirmation. Document the chosen method and test two simultaneous approval attempts for the same interval. Treat database conflict as a normal `409 ROOM_TIME_CONFLICT` response.

## 10. Official application PDF generation

- Upload and approve official templates through a scoped admin page.
- Each template has a version and effective dates. Do not overwrite a template used by prior requests.
- On submission or at the policy-defined stage, select the correct active template by room owner/workflow/booking type.
- Fill only mapped fields from validated booking data. Keep official wording and layout from the supplied source.
- Store generated PDFs in a private bucket and record file hash, template version, generated timestamp, and request ID.
- PDF download endpoint checks that the user is the applicant, authorized representative, assigned approver, or permitted admin.
- Clearly label the application document as an application, not as proof of approval. A final approval/booking confirmation should be a separate record/document if required.

## 11. API surface (suggested)

### Auth/profile
- Supabase-managed sign-up/sign-in/sign-out/reset; `/auth/confirm` callback.
- `GET/PATCH /api/profile` (restricted fields only).
- `POST /api/profile/verification-request` and scoped admin review endpoints if institutional verification is manual.

### Organizations/memberships
- `GET /api/organizations` (published/verified only for public listings where appropriate).
- `POST /api/organizations/registration-requests`.
- `GET /api/organizations/mine`.
- `GET /api/organizations/:id` with access filtering.
- `POST /api/organizations/:id/membership-requests`.
- `POST /api/organizations/:id/members/:membershipId/approve` and `/revoke` (scoped admin only).
- `POST /api/organizations/:id/verification/submit`, `/review`, `/request-changes`, `/approve`, `/reject`, `/suspend` (authority scoped; use actions, not arbitrary client status updates).
- `PATCH /api/organizations/:id/members/:membershipId/booking-permission` (explicit authorized action, audited).

### Rooms and booking
- `GET /api/rooms`, `GET /api/rooms/:id`, `GET /api/rooms/:id/availability`.
- `POST /api/booking-requests`, `GET /api/booking-requests/mine`, `GET /api/booking-requests/:id`.
- `POST /api/booking-requests/:id/submit`, `/cancel`, `/resubmit`.
- `POST /api/booking-requests/:id/approvals` with an enumerated action and server-side scope checks.
- `GET /api/booking-requests/:id/documents`, `POST /api/booking-requests/:id/generate-application`.

### Admin
- Scoped CRUD for departments, facility units, rooms, facility inventory, availability rules, blocks, workflows, templates, users, role assignments, and reports.
- Do not expose generic unrestricted CRUD for status/role/workflow tables. Use specific audited actions.

Use a consistent error format: `{ "error": { "code": "...", "message": "...", "fieldErrors": {} } }`. Use HTTP 401 for unauthenticated, 403 for unauthorized, 404 when not visible/found, 409 for conflicts, and 422 for validation failures.

## 12. File security

- Allow only approved file types and size limits configured by admins. Verify actual content when possible; do not trust extension alone.
- Generate random storage object names; retain original filenames only as metadata.
- Use private buckets and short-lived signed download URLs after authorization.
- Do not allow client-supplied arbitrary storage paths.
- Prevent cross-organization document access and path traversal.
- Apply retention rules to rejected registration files and old documents, subject to university policy.

## 13. Notifications, reliability, and observability

Use a notification queue/table with retryable delivery. Avoid sending duplicate messages on repeated requests by using idempotency keys. Email events include email confirmation, club registration received, changes requested, organization verified/rejected, membership decision, booking submitted, approval step completed, changes requested, final decision, cancellation, and reminder.

Log request IDs and safe structured events. Never log secrets, passwords, auth tokens, or sensitive attachment contents. Track server errors, failed email attempts, PDF generation failures, booking conflicts, and suspicious permission denials.

## 14. Environment and deployment

Use `.env.example` with placeholders only:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=             # server-only, if required by chosen admin operation
NEXT_PUBLIC_SITE_URL=http://localhost:3000
EMAIL_PROVIDER_API_KEY=          # optional provider
EMAIL_FROM=
```

If a direct Postgres connection is needed for migrations or scripts, use a separate server-only connection variable and the correct Supabase connection/pooler mode for the runtime. Never commit real `.env` files. Configure allowed redirect URLs, email confirmation templates, SMTP/provider limits, private Storage buckets, backup/restore plan, and production secrets before launch.

## 15. Testing requirements

### Auth/profile
- Signup confirmation, callback, login, logout, password reset, expired session, unverified email restrictions, duplicate email, and account/profile idempotency.
- A confirmed email does not automatically become a verified RUET student.

### Organization
- A user can register a club; uploaded evidence is private.
- Unverified/suspended clubs cannot be selected for booking.
- A user cannot approve their own organization verification unless explicit policy grants it (default deny).
- A normal member cannot book for a club.
- An authorized representative can book only while membership and permission are active.
- Revoked/expired representative cannot submit even if the UI still has stale state.
- Personal booking remains available for a user with no organization membership.
- User cannot read another club's private documents or internal notes.

### Rooms/workflows
- Department admin cannot modify other department rooms.
- Approval routing follows configured owner/workflow, not room-name text.
- Workflow changes do not rewrite in-flight request snapshots.
- Concurrent approvals cannot create overlapping confirmed bookings.
- Room blocks, buffers, holidays, and timezone edges are tested.

### RLS/security
- For every exposed table, test select/insert/update/delete allow and deny cases for anon/authenticated roles.
- Check table grants as well as RLS policies.
- Verify service-role/secret key is absent from browser bundles and logs.
- Test Storage authorization for private files.

### PDF/operations
- Correct template version and field mapping; private download authorization; old PDFs remain reproducible/auditable.
- Email retries and idempotency; audit records for all privileged actions.
- Migration from empty database and repeatable seed process.

## 16. Backend definition of done

Backend is not complete until migrations, RLS policies, scoped authorization, Supabase Auth flow, organization verification and membership logic, room ownership/workflows, atomic conflict prevention, private document handling, audit history, generated database types, tests, seed data, environment documentation, and deployment instructions are committed and reproducible.
