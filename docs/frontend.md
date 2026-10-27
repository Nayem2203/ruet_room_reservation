# Frontend Specification

## University Room Booking and Management System

## 1. Purpose

This document defines the frontend structure, languages, libraries,
pages, components, state handling, accessibility, and frontend/backend
boundaries.

## 2. Frontend Stack

-   **Language:** TypeScript.
-   **Framework:** Next.js with the App Router.
-   **UI library:** React.
-   **Styling:** Tailwind CSS.
-   **Component foundation:** shadcn/ui and Radix UI where appropriate.
-   **Icons:** Lucide React.
-   **Forms:** React Hook Form with Zod validation.
-   **Data fetching:** native `fetch` through typed API functions and the Supabase SSR client only where appropriate; use
    TanStack Query if client-side caching, invalidation, or polling is
    needed.
-   **Calendar:** FullCalendar React or another maintained calendar
    library.
-   **Tables:** TanStack Table for admin lists where advanced
    filtering/sorting is needed.
-   **Dates/time:** a consistent date utility such as date-fns; use the
    university's configured timezone for display and validation.
-   **PDF preview:** browser PDF viewer or a safe embedded viewer;
    actual PDF generation must happen on the server.
-   **Testing:** Vitest/React Testing Library and Playwright for
    end-to-end flows.

Use current stable compatible versions and commit the lockfile.

## 3. Application Structure

Suggested structure:

``` text
src/
  app/
    (public)/
      page.tsx
      rooms/
        page.tsx
        [roomId]/
          page.tsx
    (auth)/
      login/page.tsx
      access-denied/page.tsx
    (applicant)/
      dashboard/page.tsx
      my-requests/page.tsx
      requests/
        new/page.tsx
        [requestId]/page.tsx
    (department)/
      department/
        dashboard/page.tsx
        rooms/page.tsx
        rooms/new/page.tsx
        rooms/[roomId]/edit/page.tsx
        requests/page.tsx
        calendar/page.tsx
        settings/page.tsx
    (central-admin)/
      central/
        dashboard/page.tsx
        facilities/page.tsx
        requests/page.tsx
        calendar/page.tsx
    (super-admin)/
      admin/
        dashboard/page.tsx
        departments/page.tsx
        organizations/page.tsx
        users/page.tsx
        rooms/page.tsx
        workflows/page.tsx
        templates/page.tsx
        reports/page.tsx
        audit-logs/page.tsx
    api/
      ... route handlers
  components/
    layout/
    navigation/
    rooms/
    booking/
    availability/
    applications/
    approvals/
    admin/
    forms/
    feedback/
  lib/
    api/
    auth/
    validation/
    date/
    formatting/
  hooks/
  types/
```

This is a suggested starting structure. Keep route groups and
permissions clear; avoid putting all business logic inside page
components.

## 4. Main Pages

### 4.1 Public home / room discovery

-   Strong page title and room search.
-   Search input supports room name, code, department, and building.
-   Filters for department, room type, capacity, facilities, and
    date/time.
-   Featured or frequently used rooms can be shown if the university
    wants this.
-   Room cards show photo, name, owner, type, capacity, key facilities,
    and availability summary.
-   Login is required before submitting a request.
-   Do not display private booking details.

### 4.2 Search results

-   Search field and selected filters remain visible.
-   Grid/list view switch if useful.
-   Sort by name, capacity, or relevance.
-   Clear all filters.
-   Loading skeletons, no-results state, error state, and retry action.
-   Pagination or server-driven incremental loading for large
    inventories.
-   Mobile filters open in a drawer/sheet.
-   Do not claim live availability until the API response confirms it.

### 4.3 Room details

-   Room name, room code, department/owner, building/floor,
    location/directions, photos, description, capacity, and booking
    rules.
-   Facility list with quantity, presence, and condition where relevant.
-   Date picker and availability calendar.
-   Clear available/occupied/closed/maintenance legend.
-   Booking duration and allowed lead-time rules.
-   Main CTA: `Apply for Booking`.
-   If unavailable, show the conflict/closure and suggest another slot
    where possible.
-   On small screens, keep the primary booking action easy to find
    without covering content.

### 4.4 Booking application wizard

Use a clear step-by-step flow with progress indication: 1. Room and
date/time. 2. Event details and expected attendance. 3.
Organization/applicant details. 4. Required facilities and attachments.
5. Review all information and formal application preview. 6. Submit
application.

Requirements: - Save draft where supported. - Show field-level errors
and an error summary. - Recheck availability before final submission. -
Show the chosen room's owning authority so the applicant understands
where the request will go. - Generate the official document through a
server endpoint; never generate official document content only in the
browser. - Clearly separate `Download application` from
`Submit application`. - Prevent duplicate submission while a request is
processing. - Show confirmation and request ID after successful
submission.

### 4.5 Applicant dashboard

-   Summary cards for pending, changes requested, approved/upcoming, and
    completed/cancelled requests.
-   Request list with room, event, date/time, status, and last updated.
-   Search/filter by status and date.
-   Request details page with progress timeline, comments, documents,
    decision, and allowed actions.
-   Download generated application and approved confirmation document if
    available.
-   Do not expose private approver notes unless explicitly
    applicant-visible.

### 4.6 Department dashboard

-   Scope banner naming the current department.
-   Summary: pending requests, upcoming bookings, rooms, and
    maintenance/closures.
-   Tabs or navigation for rooms, requests, calendar,
    inventory/facilities, templates, and department settings---only show
    permitted sections.
-   Request queue with room, event, applicant/organization, date/time,
    submission time, and current step.
-   Review page with application PDF, submitted details, conflict
    checks, and actions.
-   Actions: approve/forward, reject with reason, request changes, or
    delegate where permitted.
-   Confirm destructive or final actions.
-   Department staff must not switch to or edit another department
    unless they have explicit cross-department permission.

### 4.7 Central facilities dashboard

-   Similar to the department dashboard but scoped to centrally owned
    facilities.
-   Manage central room inventory and closures.
-   Review requests assigned to DSW/administration.
-   Show only the central facilities the user is authorized to manage.

### 4.8 Super admin dashboard

-   System-wide counts and pending queues.
-   Manage departments, facility units, organizations, users, room
    ownership, facility catalog, approvers, workflows, templates, global
    policies, reports, and audit logs.
-   Provide clear confirmation for ownership changes and permission
    changes.
-   Show warnings when a room has no owner, no active approver, or no
    application template mapped.
-   Support CSV export where authorized.

## 5. Shared Components

-   `AppShell`: responsive sidebar/top bar and content area.
-   `RoleAwareNavigation`: navigation based on server-verified
    permissions.
-   `RoomSearchBar` and `RoomFilterPanel`.
-   `RoomCard` and `RoomFacilityList`.
-   `AvailabilityCalendar` and `TimeSlotPicker`.
-   `BookingStepper` and `BookingSummary`.
-   `ApplicationDocumentPreview` and `DocumentDownloadButton`.
-   `RequestStatusBadge` and `RequestTimeline`.
-   `ApprovalActionPanel`.
-   `DataTable`, `Pagination`, `EmptyState`, `ErrorState`,
    `LoadingSkeleton`.
-   `ConfirmDialog`, `Toast/Alert`, and accessible form fields.

Shared components must accept typed data and avoid duplicating business
rules.

## 6. Frontend Data and Validation

-   Define TypeScript types for API requests and responses.
-   Validate form input using Zod on the frontend for usability and
    repeat the validation on the backend for security.
-   Treat backend data as the source of truth for permissions, room
    ownership, status, availability, and approval routing.
-   Do not trust a role, owner ID, request status, or approver ID stored
    in client state.
-   Keep API errors understandable and map field errors to the correct
    controls.
-   Use optimistic updates only for safe actions; approval and booking
    state should be confirmed by the server.
-   Invalidate/refetch affected requests, room availability, and
    dashboards after a successful mutation.

## 7. Responsive Behavior

### Mobile (roughly below 640px)

-   Single-column room cards.
-   Search and filter controls stack vertically.
-   Filters open in a bottom sheet/drawer.
-   Booking wizard uses one step per screen when appropriate.
-   Tables become compact cards or horizontally scroll only when
    necessary.
-   Touch targets should generally be at least 44 by 44 CSS pixels.
-   Avoid tiny text and horizontally overflowing forms.

### Tablet (roughly 640--1024px)

-   Two-column room grid when space allows.
-   Collapsible sidebar.
-   Calendar and request list adapt to available width.
-   Forms use one or two columns based on content.

### Desktop (roughly above 1024px)

-   Persistent sidebar for authenticated dashboards.
-   Room grid of two to three columns depending on content width.
-   Detail page can use a main content column plus a
    booking/availability side panel.
-   Admin pages can use full-width tables and multi-panel review
    layouts.
-   Set a readable maximum content width and preserve spacing.

Do not depend only on screen width; use CSS grid/flexbox and test real
content lengths.

## 8. Accessibility

-   Semantic headings, landmarks, and buttons.
-   Keyboard-accessible menus, dialogs, date pickers, and calendars.
-   Visible focus states.
-   Labels and helpful error text for every input.
-   Sufficient color contrast; status must use text/icons as well as
    color.
-   Respect reduced-motion preferences.
-   Provide accessible names for icon-only buttons.
-   Use accessible table headers and announce status changes where
    practical.

## 9. Light and Dark Themes

-   Support both themes using semantic design tokens, not hardcoded
    colors throughout components.
-   Default to system preference or light mode, with a user-selectable
    theme toggle.
-   Persist theme preference safely using the chosen theme provider.
-   Check charts, calendars, form controls, borders, shadows, disabled
    states, and PDF preview in both themes.
-   Official generated PDFs should use the official document template
    and should not inherit the website's dark theme.

## 10. Security Boundaries

Frontend route protection improves the user experience but is not
security by itself. Every API call must be authorized on the server.
Never rely on hiding a button to protect an action.

## 11. Frontend Definition of Done

-   Main flows work on mobile, tablet, and desktop.
-   Loading, empty, error, success, and permission-denied states are
    implemented.
-   Search filters work together and are reflected in the displayed
    results.
-   Booking forms show validation and do not double-submit.
-   Status timelines match server history.
-   Room ownership and availability shown in the UI come from the
    backend.
-   Light and dark themes are legible.
-   Keyboard navigation and basic accessibility checks pass.
-   No secrets or privileged decisions exist only in frontend code.

## 12. Organization Selection and Membership UX

The frontend must make the difference between personal and organization booking clear.

### Booking mode
- Offer `Book in my own name` and `Book on behalf of an organization` as distinct choices.
- Personal booking must not require organization membership.
- For organization booking, load the dropdown from an authenticated endpoint that returns only organizations the current user is authorized to represent.
- Do not populate the dropdown from the full public organization list.
- Show the user's role next to the organization name, e.g. `RUET IoT Club — Representative`.
- If the user has no eligible organizations, show a helpful message explaining that an authorized organization administrator must add them and grant booking permission.
- Never let the user grant themselves membership or representative permissions from the booking form.

### Server response handling
- The frontend may hide unauthorized choices for usability, but backend checks are the security boundary.
- Handle `403 Forbidden` gracefully if a membership is revoked or permission changes while the form is open.
- Explain that the user is no longer authorized and preserve unrelated form data where safe.
- Refresh the eligible-organization list after membership changes.
- Display the applicant's organization role on the request summary and progress page, when applicable.

### Organization management UI
For authorized organization administrators, provide a member list with name, university identifier where appropriate, role, membership status, and booking permission. Only show management controls to users with the relevant scoped permission. Confirm role changes and revocations. Super admin can verify/suspend organizations and audit those actions.

Do not treat client-side role data, disabled buttons, or a hidden dropdown as authorization. Every mutation must be checked by the backend.


## 13. Account, Club Registration, and Verification Screens

### 13.1 Authentication pages

Implement responsive pages for sign up, email confirmation pending, confirmation callback/success, login, forgot password, reset password, session expired, and access denied. Show field-level validation, loading state, server error, success state, and resend-confirmation cooldown. Use RUET email guidance only after the correct domain/pattern is officially confirmed; do not hardcode a guessed student-email pattern.

### 13.2 Profile and institutional verification

A user has one personal account. Profile page shows email confirmation separately from institutional verification. If there is no official RUET student-status integration, show `Verification pending/not verified` and a documented manual verification request flow if required. Do not show a false “Verified RUET Student” badge merely because the email was confirmed.

### 13.3 Register an organization

Build a multi-step form:
1. Basic information: name, type, description, department affiliation, official contact details.
2. Current leadership: applicant's claimed role, current president/general secretary where relevant, faculty adviser/authorized contact if applicable.
3. Evidence: recognition/approval letter, current committee list, adviser endorsement, or authorization letter; private upload with type/size guidance.
4. Review and declaration: show all fields and explain that submission is not approval and does not yet grant booking rights.
5. Submission receipt: request code, current status, expected next action if configured, and link to status timeline.

Status pages support `Submitted`, `Under review`, `Changes requested`, `Verified`, `Rejected`, and `Suspended`. Display applicant-facing reviewer comments and clear next steps. Never display internal-only notes or private documents to unrelated users.

### 13.4 Join an existing club

Verified club directory with search/filter by name, type, department. Club details show public information and verification status. A user submits a membership request and sees its status. Membership approval is separate from booking permission. If the user is a member without booking permission, explain this rather than displaying a misleading booking option.

### 13.5 Account booking mode

At booking start, show two options: `Myself (Individual)` and `On behalf of a Club/Organization`. Always allow individual mode to an eligible signed-in user. In organization mode, fetch the authorized organizations from the server; never build the list from local state or all organizations. If none are eligible, explain that a verified club and active booking permission are required and link to join/register flows.

### 13.6 Organization admin screens

Scoped organization admins can view member requests, active members, role, booking permission, and validity dates. Permission changes require explicit confirmation and server authorization. Show a warning before revoking a representative because future booking submissions will be blocked; preserve prior requests and history.

### 13.7 Error handling

Handle `EMAIL_NOT_CONFIRMED`, `INSTITUTIONAL_VERIFICATION_REQUIRED`, `ORGANIZATION_NOT_VERIFIED`, `MEMBERSHIP_NOT_ACTIVE`, `BOOKING_PERMISSION_REQUIRED`, `AUTHORITY_SCOPE_DENIED`, `ROOM_TIME_CONFLICT`, and validation errors with plain-language messages. The backend remains authoritative if client state is stale.
