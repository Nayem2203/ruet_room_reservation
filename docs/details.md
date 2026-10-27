# University Room Booking and Management System

## Project Overview and Functional Requirements

**Document purpose:** This file defines the overall product
requirements. `frontend.md`, `backend.md`, and `ui-ux.md` provide the
implementation details for their respective areas.

## 1. Project Goal

Build a university-wide web application that lets students, clubs,
organizations, teams, departments, and authorized staff find rooms,
check availability, submit booking applications, download formal
application documents, and track approval progress online.

The system covers both: - **Department-owned facilities:** classrooms,
seminar rooms, conference rooms, exam halls, laboratories, jury rooms,
and other special rooms. - **Central facilities:** central auditorium,
central seminar rooms, central conference rooms, innovation hub, central
cafe/event spaces, and other facilities managed centrally.

Examples include `CSE Seminar Room`, `CSE Classroom 201`,
`EEE Hall Room 302`, and `Civil Jury Room`. These are examples, not a
final inventory.

## 2. Core Rules

1.  Every room has a unique ID and an explicitly configured owner: a
    department or a central facilities unit.
2.  The system routes a request using the room's saved owner and
    approval workflow---not by guessing from the room name.
3.  A CSE room request goes to the authorized CSE approver(s); an EEE
    room request goes to the authorized EEE approver(s); central
    facilities go to the configured DSW/administration authority.
4.  A super admin can configure and manage the whole system.
5.  An authorized department administrator can manage their own
    department's rooms, facilities, users/roles within their permitted
    scope, booking rules, templates, and requests. They cannot manage
    another department unless separately granted permission.
6.  Students can search rooms without knowing the exact department
    structure, inspect facilities and quantities, check availability,
    apply, download their application, and track progress.
7.  A submitted request is not a confirmed booking. A booking becomes
    confirmed only after all required approval steps are completed.
8.  The system must prevent overlapping confirmed bookings for the same
    room.
9.  Application templates are official, versioned documents supplied by
    the university. The system must not invent official wording.
10. All important actions and approval decisions must be recorded in an
    audit history.

## 3. User Roles and Permissions

### 3.1 Public visitor

-   View public room information and facilities.
-   Search and filter rooms.
-   View availability information that the university permits to be
    public.
-   Must sign in before submitting a booking request.

### 3.2 Student / Applicant

-   Maintain basic profile information.
-   Represent themselves or an organization, subject to configured
    policy.
-   Search by room name, department, room type, capacity, location,
    date, time, and facilities.
-   View room details, photos, equipment quantities, booking rules, and
    availability.
-   Submit, save as draft, and track booking requests.
-   Download generated application documents.
-   Respond to requests for corrections or additional documents.
-   Request cancellation according to university policy.
-   View decision history and rejection reasons.

### 3.3 Organization representative

-   Submit requests on behalf of an approved club, organization, team,
    or department.
-   Select an organization they are authorized to represent.
-   View requests submitted for that organization, subject to
    permissions.
-   Maintain organization information only if granted that permission.

### 3.4 Department administrator / department approver

Each department can have one or more explicitly authorized users. -
Manage rooms owned by their department. - Add/edit room details, photos,
capacities, locations, facilities, equipment quantities, opening hours,
closures, and booking rules. - Manage department-specific application
templates and workflow settings if granted permission. - Review requests
for rooms owned by that department. - Approve, reject, request changes,
or forward requests according to the configured workflow. - View their
department's calendar, booking history, reports, and audit events. -
Manage department-level staff roles only within their authorized
scope. - Cannot access or change other departments' records by changing
a URL or API request.

### 3.5 Central facility administrator / DSW / administration approver

-   Manage centrally owned facilities.
-   Configure central facility availability and restrictions.
-   Review and decide requests assigned to the central authority.
-   View central booking calendars and reports.
-   Access only the records permitted by their role.

### 3.6 Super admin

-   Full system-wide configuration and oversight.
-   Create and manage departments, central facility units, rooms, users,
    roles, and organization records.
-   Assign room ownership and authorized approvers.
-   Configure approval workflows and application-template mappings.
-   Configure global settings, booking rules, and notification settings.
-   View all requests, reports, and audit logs.
-   Disable accounts or revoke permissions when required.
-   Every privileged action must be audited.

**Initial setup requirement:** the super admin must be able to add all
university data. Departments must also be able to manage their own
resources after the super admin grants or assigns the appropriate
department permissions.

## 4. Room Directory and Inventory

Each room should support: - Unique room ID/code. - Display name and
optional alternate/search name. - Room type: classroom, seminar room,
conference room, exam hall, laboratory, jury room, auditorium,
innovation/event space, cafe/event area, or configurable custom type. -
Owner department or central facilities unit. - Building, floor, room
number, campus/area, and directions. - Seating capacity and optional
standing capacity. - Description, room photos, accessibility
information, and permitted use. - Status: active, temporarily
unavailable, maintenance, or retired. - Availability schedule, opening
hours, blackout periods, and booking restrictions. - Facilities and
equipment inventory.

### 4.1 Facilities and quantities

Facilities must be configurable rather than hardcoded. Examples: - Air
conditioning: present/not present and quantity. - Projector: present/not
present and quantity. - Smart board: present/not present and quantity. -
TV/display: present/not present and quantity. - Microphones: quantity
and type where needed. - Sound system: present/not present and
quantity/details. - Seats/chairs, tables, whiteboard, stage, lighting,
lab equipment, computers, power outlets, Wi-Fi, and other configurable
facilities.

Store a facility record separately from its room-specific availability
and quantity. Support notes, condition, and whether the facility is
included or requires special permission.

## 5. Search, Availability, and Booking

### Search

Users should be able to search by room name, room code, department,
building, room type, capacity, and facilities. Filters should combine
correctly and be usable on mobile.

### Availability

-   User selects a date and start/end time.
-   Show available, pending (where policy permits showing),
    confirmed/booked, closed, and maintenance periods with clear labels.
-   Availability must account for confirmed bookings, room closures,
    setup/cleanup buffers, and room rules.
-   Never show a time slot as available if it conflicts with a confirmed
    booking.
-   The server must re-check availability during submission and final
    approval.
-   Apply database-level protection/transactions to prevent two
    concurrent approvals from creating overlapping confirmed bookings.
-   The policy for pending requests must be configurable: pending
    requests may or may not temporarily hold a time slot.

### Booking form

Collect only the information required by the selected room and
application template: - Applicant identity and contact details from the
profile where possible. - Club/organization/department, if applicable. -
Event title, purpose, description, event category. - Selected room,
date, start time, end time, setup/cleanup time if applicable. - Expected
attendance. - Facilities/equipment requested. - Additional notes and
supporting documents. - Confirmation that the applicant accepts
applicable room rules.

Validate the date, time, duration, attendance against capacity, required
fields, document type/size, and booking policy.

## 6. Formal Application Documents

The university will provide separate official application formats.
Support each format as a versioned template.

Expected flow: 1. Applicant selects a room and completes the booking
form. 2. Backend resolves the room owner, approval workflow, and
applicable application template. 3. The system fills the template using
validated application data. 4. Applicant previews and downloads a PDF;
the document can also be accessed later from the request page. 5. The
applicant submits the request online. 6. Authorized approvers can view
the submitted data and generated document. 7. After approval, the system
may generate a separate approval/confirmation document if the university
provides that format.

Requirements: - Preserve official wording, headings, recipient, layout,
and signature areas from the supplied template. - Use a stable
application/request number. - Store the generated document or an
immutable version/reference with the template version and generation
timestamp. - If a template changes later, do not silently replace the
historical document for an existing application. - Mark document type
clearly: application, revised application, or approval/confirmation. -
Do not claim that a generated application is approved. - Protect
documents so only authorized users can access them. - Support templates
for different departments and central authorities.

## 7. Approval Workflow

Each room or facility should reference a configurable workflow. The
workflow may have one or multiple sequential approval steps.

Example: - CSE Seminar Room → CSE authorized approver. - EEE Hall Room
302 → EEE authorized approver. - Central Auditorium → configured
DSW/administration approver. - A special event may require additional
sequential approvals if university policy says so.

Workflow configuration should include: - Workflow name and
owner/scope. - Ordered steps. - Required role or specifically assigned
approver. - Whether all steps are mandatory. - Allowed actions at each
step. - Escalation/delegation policy, if approved by the university. -
Template mapping. - Notifications for submission, reassignment,
decision, and overdue requests.

Do not hardcode routing based on text such as
`roomName.includes("CSE")`. Use database relationships and server-side
authorization.

## 8. Application Status and Tracking

Recommended statuses: - Draft - Submitted - Pending review - Under
review - Changes requested - Resubmitted - Approved - Rejected -
Cancelled - Completed

Store status changes as history records with timestamp, actor, action,
and comments. The applicant dashboard should show: - Request/application
number. - Room and event details. - Current status and current approval
step. - Timeline of previous steps. - Last update time. - Comments and
requested corrections. - Generated documents. - Final decision and
rejection reason, when applicable.

Avoid showing private internal notes to applicants unless explicitly
marked as applicant-visible.

## 9. Notifications

Start with in-app and email notifications. SMS can be added later.
Notify the appropriate people when: - A request is submitted. - A
request is assigned to an approver. - A decision is made. - Corrections
or extra documents are requested. - A request is resubmitted. - A
booking is confirmed or cancelled. - A booking is approaching, if
reminders are enabled.

Notification failures must not silently lose the booking request; save
notifications and retry failed delivery where possible.

## 10. Reports and Administration

-   Room utilization by department, room type, and date range.
-   Upcoming confirmed bookings.
-   Pending requests and how long they have been pending.
-   Rejection/cancellation summaries.
-   Facility inventory reports.
-   Export permitted reports to CSV/PDF.
-   Audit log search for privileged actions and approval decisions.

## 11. Security and Governance

-   Enforce authentication and role-based access control on the server.
-   Enforce department/facility scope for every relevant API operation.
-   Validate all inputs server-side.
-   Rate-limit sensitive endpoints where appropriate.
-   Secure file upload and download access.
-   Store secrets in environment variables, never in frontend code or
    source control.
-   Use secure session/cookie settings.
-   Log privileged changes and approval actions.
-   Back up the database and test restoration.
-   Apply data-retention and privacy rules approved by the university.
-   Use transactions and database constraints for booking confirmation.
-   Do not trust client-submitted role, owner, status, or approval
    authority values.

## 12. Recommended Technology

-   Frontend: Next.js with TypeScript, React, Tailwind CSS, and
    shadcn/ui.
-   Backend: Next.js Route Handlers / server-side services in
    TypeScript.
-   Database: PostgreSQL.
-   Data access: Supabase database client / SQL migrations, with schema validation and indexes.
-   Authentication: Supabase Auth with email confirmation and secure Next.js SSR sessions; add approved institutional SSO only if RUET provides a supported integration.
-   Calendar: FullCalendar or a comparable React calendar component.
-   PDF: server-side PDF generation using the approved templates.
-   File storage: Supabase Storage private buckets with server-authorized access and short-lived signed URLs.
-   Testing: unit tests, API/integration tests, permission tests, and
    booking-conflict tests.

## 13. Delivery Phases (Follow `phases.md` exactly)

- **Phase 0 — Setup and foundation:** project setup, Supabase/PostgreSQL, SQL migrations, RLS, server architecture, seed candidates, environment and test foundation.
- **Phase 1 — Identity and registration:** student account, email verification, login/logout/reset, profile and institutional verification, club registration, club review, membership requests, representative permission, and security tests.
- **Phase 2 — Main product:** room discovery, inventory, search, availability, booking, approval workflows, status timeline, PDF generation, notifications, scoped admin dashboards, and reporting.
- **Phase 3 — Completion and launch:** RUET data validation, official templates/approvers, security/performance/accessibility review, deployment, backup/restore, documentation, and handover.

Antigravity must complete each phase's acceptance criteria and report actual test results before moving to the next phase. Do not activate production bookings until RUET has confirmed the room inventory, approval authorities, policies, and official application templates.

## 14. Acceptance Criteria

The first production-ready version should meet these tests: - A student
can find a room by name and filter by department, type, capacity, and
facilities. - Each room displays accurate facility presence and
quantities. - A CSE-owned room request is routed to the configured CSE
authority; an EEE-owned room request is routed to the configured EEE
authority. - Central facilities route to their configured central
authority. - A department administrator can manage their own rooms but
cannot edit another department's rooms. - A super admin can add and
manage all departments, rooms, facilities, roles, workflows, and
templates. - An applicant can download the correct formal application
document. - The applicant can track every visible status transition and
see the final decision. - The system blocks overlapping confirmed
bookings. - All privileged changes and decisions are auditable.

## 15. Organization Membership and Booking Authorization (Required Security Rule)

A user must never be able to apply on behalf of an organization merely by selecting its name in a form.

### Organization verification
- Organizations are created or verified by the super admin, or by another explicitly authorized administrator.
- Each organization has a status such as `pendingVerification`, `verified`, `suspended`, or `inactive`.
- Only verified and active organizations may be used for organization bookings.
- The system must keep an auditable record of who verified or changed an organization's status.

### Membership and representative permissions
- Store organization membership as a separate relationship between a user and an organization.
- Membership has its own status: `pending`, `active`, `suspended`, or `revoked`.
- Membership role and booking permission are separate concepts. Being a member does not automatically grant permission to submit bookings.
- Supported roles may include `member`, `representative`, and `organizationAdmin`.
- Only an active member with explicit `canApplyForBookings` permission may submit a request on behalf of that organization.
- Organization administrators may manage members only if an authorized university administrator has granted that scope.
- The super admin or authorized organization administrator must be able to add, verify, suspend, or revoke memberships according to university policy.
- When a membership or permission is revoked, future submissions must be blocked immediately. Existing requests remain in the audit history and are handled according to policy.

### Submission-time verification
On every organization booking submission, the backend must independently verify:
1. The signed-in applicant's identity from the trusted session.
2. The organization exists and is verified/active.
3. The applicant has an active membership in that exact organization.
4. The membership grants explicit booking-submission permission.
5. The selected room, owner, and approval workflow are valid.
6. The applicant is not attempting to set their own role, membership status, organization status, approver, or request status through client input.

If any check fails, reject the request (normally HTTP `403 Forbidden`, or a suitable validation response) and do not create a submitted booking request. Do not rely on hiding organizations in the frontend as the security control.

### Personal booking remains available
Provide two distinct modes:
- **Personal booking:** an eligible student applies in their own name, without claiming to represent an organization.
- **Organization booking:** the applicant selects an organization only if the server confirms their active membership and explicit booking permission.

### Transparency and audit
- The application should record the applicant and the organization they are authorized to represent.
- Approvers should see the applicant's name and their organization role.
- Log membership grants/revocations, organization verification changes, and organization booking submissions.
- Never expose another organization's private membership list to unauthorized users.

## 16. Updated Acceptance Tests for Organization Security

- A student who is not a member cannot submit a request on behalf of an organization.
- A member without `canApplyForBookings` cannot submit an organization booking.
- A representative of Organization A cannot submit on behalf of Organization B unless separately authorized in B.
- A suspended/unverified organization cannot receive new booking requests.
- A revoked membership immediately blocks future organization submissions.
- A user cannot bypass these checks by calling the API directly or changing request payload values.
- An eligible student can still submit a personal booking.


## 17. Complete Account, Club Registration, and Verification Journey

### 17.1 One student account, two booking modes

Each person has one account, created using a university email and verified through email confirmation. The same account can submit individual bookings and, when separately authorized, bookings on behalf of a club. Do not require a second account for club use.

Email verification confirms control of the mailbox only. It does not by itself prove current RUET enrollment, club membership, committee position, or booking authority. Keep institutional verification, organization verification, membership, and booking permission as separate records/statuses.

### 17.2 Register a new club

An email-confirmed user selects **Register an Organization** and submits the organization name/type, associated department (if applicable), short description, official contact information if available, claimed position, current committee information, faculty adviser/authorized contact if applicable, and evidence such as an official recognition/approval letter, current committee list, adviser endorsement, or authorization letter. Evidence is private and visible only to the applicant and authorized reviewers.

The applicant is a **proposed representative**, not automatically a verified club officer. The request enters `submitted` and then `under_review`. The reviewer can mark `changes_requested`, `verified`, or `rejected`, with a reason and audit history. Verified organizations can later be suspended if needed.

### 17.3 Who verifies the club?

The responsible authority must be configurable in the admin system. Suggested defaults for RUET to confirm: department-based club → authorized department authority; central/university-wide club → the authority formally designated by RUET; department/unit profile → Super Admin or authorized university administrator. RUET's public DSW page describes support for student club events and allocation of central event facilities, but that does not prove DSW is the sole verifier for all clubs or rooms. Do not hardcode an unconfirmed authority.

### 17.4 How the representative becomes a member

After club verification, the applicant's committee position/authorization is reviewed separately. Their membership is activated and booking permission is granted only by an authorized reviewer. For an existing club, a user can select **Join a Club**, submit a membership request, and wait for approval by an authorized club administrator or configured authority. Being a member does not automatically allow booking.

Use separate fields for organization verification status, membership status, and `can_apply_for_bookings`. Permission must have validity dates and be revocable when the committee changes.

### 17.5 Booking form behavior

At the start of booking, ask: **Who are you booking for?** Options: `Myself (Individual)` and `On behalf of a Club/Organization`. Personal mode works without club membership. Organization mode shows only verified organizations where the current user has an active membership and explicit booking permission. The backend must repeat all checks at submission; never trust a client dropdown or organization ID alone.

### 17.6 Review and committee renewal

Users can track registration status, upload requested corrections, and see reviewer comments intended for applicants. Internal reviewer notes remain private. When a new committee is approved, expire/revoke previous representative permissions, preserve old booking records, and grant new permissions with validity dates. Do not re-verify the organization's existence every time its committee changes unless RUET policy requires it.

## 18. RUET-specific information and source-of-truth rules

Use official RUET public websites to build an editable initial directory of faculties, departments, institutes, central facilities, and contact/authority candidates. Official RUET pages currently list four faculties and departments including CSE, EEE, ECE, ETE, CE, Architecture, URP, BECM, ME, IPE, GCE, MTE, ChE, MSE, Chemistry, Humanities, Mathematics, and Physics; institute/department naming can differ across pages and may change. Treat these as seed candidates requiring administrator review, not immutable constants.

The RUET Directorate of Students' Welfare (DSW) public page says it supports student clubs and assists with allocating the Auditorium, Cafeteria, Central field, and other logistics for club, society, and department events. Use this as a source-backed candidate for central event workflows only after RUET confirms the exact authorization structure.

No official public inventory of every bookable classroom, seminar room, laboratory, jury room, equipment quantity, or current approval route was confirmed during specification drafting. Do not fabricate this data. Super Admin/authorized departments must import and verify room inventory, capacities, facilities, schedules, templates, and approver assignments before real bookings are enabled.
