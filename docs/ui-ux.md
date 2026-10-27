# UI/UX Design System

## University Room Booking and Management System

## 1. Design Direction

Create a clean, trustworthy, modern university service. The website
should feel as easy to use as a hotel or meeting-room booking product
while remaining formal enough for official applications and university
administration.

Design principles: - Find a room quickly. - Show the facts needed to
choose a room. - Make availability easy to understand. - Make the next
action obvious. - Show application progress clearly. - Keep admin tools
powerful but scoped and safe. - Use consistent patterns across
departments. - Avoid clutter, decorative gradients everywhere, and
oversized dashboards that hide important tasks.

## 2. Brand and Color Palette

Use a university-appropriate deep blue as the primary color, teal for
supportive accents, and clear semantic colors for statuses. Confirm
official RUET branding before production; these are proposed UI colors,
not official brand specifications.

### Light theme

-   Primary: `#1D4ED8` (blue; primary actions and active navigation).
-   Primary hover: `#1E40AF`.
-   Accent: `#0F766E` (teal for selected supporting accents).
-   App background: `#F8FAFC`.
-   Surface/card: `#FFFFFF`.
-   Elevated surface: `#FFFFFF`.
-   Main text: `#0F172A`.
-   Secondary text: `#475569`.
-   Muted text: `#64748B`.
-   Border: `#E2E8F0`.
-   Input background: `#FFFFFF`.
-   Success: `#15803D`.
-   Warning: `#B45309`.
-   Danger: `#B91C1C`.
-   Information: `#0369A1`.

### Dark theme

-   App background: `#0B1220`.
-   Main surface/card: `#111827`.
-   Elevated surface: `#172033`.
-   Main text: `#F1F5F9`.
-   Secondary text: `#CBD5E1`.
-   Muted text: `#94A3B8`.
-   Border: `#293548`.
-   Primary: `#60A5FA`.
-   Primary hover: `#93C5FD`.
-   Accent: `#2DD4BF`.
-   Success: `#4ADE80`.
-   Warning: `#FBBF24`.
-   Danger: `#F87171`.
-   Information: `#38BDF8`.

### Color rules

-   Use semantic design tokens rather than repeating raw colors in
    components.
-   Maintain WCAG AA contrast where possible.
-   Never communicate availability or status by color alone; include
    text and/or icons.
-   Do not make every card a different color.
-   Use colored backgrounds sparingly, mainly for subtle status panels
    and alerts.
-   Test calendar states, disabled controls, focus outlines, charts, and
    dropdowns in both themes.
-   Use the approved official brand colors if the university provides
    them.

## 3. Typography

Recommended font: - **Inter** for English UI text and numbers. - For
Bangla text, use **Noto Sans Bengali** or another tested
Bengali-supporting font. - Define a font fallback stack so all glyphs
render correctly. - Do not use a decorative display font for forms,
tables, or official application content.

Type scale: - Page title: 28--32px desktop, 24--28px mobile, weight
650--700. - Section heading: 20--24px, weight 600. - Card title:
16--18px, weight 600. - Body: 14--16px, line-height around 1.5. - Labels
and metadata: 12--14px, with readable contrast. - Buttons: 14--16px,
weight 550--600. - Long application text: readable 14--16px in preview;
final PDF follows the official template.

Use a consistent type scale and avoid too many font weights. Use `rem`
units for accessibility.

## 4. Spacing, Grid, and Shape

-   Base spacing unit: 4px.
-   Typical spacing: 8, 12, 16, 20, 24, 32, 40, 48px.
-   Main content maximum width: approximately 1280px, adjusted for wide
    admin tables.
-   Page horizontal padding: 16px mobile, 24px tablet, 32px desktop.
-   Standard card radius: 12--16px.
-   Input/button radius: 8--10px.
-   Modal radius: 16px.
-   Border: thin, subtle, and consistent.
-   Shadows: low contrast, used only to show elevation.
-   Use whitespace to separate content instead of adding more borders.

## 5. Navigation and Page Layout

### Public website

Desktop: - Header with university/system name, Rooms, Booking Guide, My
Requests (when signed in), theme switch, and profile/login. - Room
discovery hero with search field. - Filter sidebar or horizontal filter
area. - Room result grid with a consistent card size. - Footer with
help, booking policy, and contact details.

Mobile: - Compact header with menu. - Search prominently near the top. -
Filters open in a drawer or bottom sheet. - One-column result cards. -
Avoid sticky controls that cover room content.

### Authenticated dashboards

Desktop: - Left sidebar with role-appropriate navigation. - Top bar with
page title/breadcrumbs, notifications, theme toggle, and profile menu. -
Main content with a consistent maximum width. - Department/facility
scope shown clearly in management dashboards.

Mobile: - Collapsible navigation drawer. - Stacked summary cards. -
Tables converted to compact cards when that improves usability. -
Important actions remain reachable without horizontal scrolling.

## 6. Room Cards

Every room card should have a consistent hierarchy: 1. Room photo or
neutral room-type placeholder. 2. Room name. 3. Department/facility
owner and room type. 4. Capacity with a people icon. 5. Two to four key
facility chips, e.g. `AC`, `Projector`, `Smart board`. 6. A short
availability summary if current availability data exists. 7. A clear
`View details` action.

Design details: - Use consistent image ratios, e.g. 16:9. - Do not show
too many facility chips; show a few plus `+N facilities`. - Provide the
full facility list on the details page. - Use neutral card backgrounds
with subtle borders. - Use a subtle hover border/shadow on desktop, with
no required hover behavior on touch devices. - Make the title and
details link keyboard accessible. - Avoid showing `Available now` unless
it is based on a current availability query.

## 7. Room Details Page

Suggested desktop layout: - Breadcrumbs: Rooms / Department / Room. -
Main column: photos, room description, full facilities list, location,
rules. - Side panel: capacity, availability calendar, date/time picker,
and `Apply for Booking`. - Below: booking rules, access notes, and
related rooms.

On mobile: - Stack the content. - Put date/time selection close to the
booking action. - Use a full-width primary button. - Keep the full
facility inventory readable.

Facility rows should show: - Facility name. - Available/not available. -
Quantity and unit where meaningful. - Optional condition/details.
Example: `Projector — Available — 2 units`;
`TV display — Not available`.

## 8. Search and Filters

-   Search supports room name, room code, department, building, and
    aliases.
-   Filters: department, room type, capacity, facilities, date, and
    time.
-   Selected filters appear as removable chips.
-   Provide `Clear all`.
-   Show result count and useful sort options.
-   On mobile, filters open in a sheet with `Apply filters` and `Reset`.
-   Empty result state should explain how to broaden the search.
-   Debounce text search where appropriate, but don't delay explicit
    booking availability checks.
-   Preserve filters when opening a room and navigating back where
    practical.

## 9. Availability Calendar

Use a clear calendar and time-slot interface. - Calendar legend:
Available, Pending/temporary hold if applicable, Confirmed, Closed,
Maintenance. - Pair colors with labels/icons/patterns for
accessibility. - Show the timezone clearly where necessary. - Display
start/end times and duration. - Disable impossible or unavailable time
slots. - Show a useful reason for unavailable periods without exposing
private event details. - Include setup/cleanup buffer rules if they
affect the slot. - Recheck availability on the server at submission and
final approval. - Avoid overly dense calendars on mobile; use a date
selector and list of slots.

## 10. Booking Wizard

Use a visible stepper and a short sequence: 1. Room/date/time. 2. Event
details. 3. Applicant/organization. 4. Facilities/attachments. 5. Review
and application preview. 6. Submit.

UX requirements: - Show the selected room and authority destination. -
Use progressive disclosure: only show fields required by the selected
room/template/policy. - Provide clear required/optional labels. -
Validate inline and summarize errors at the top. - Preserve user input
if a validation error occurs. - Warn before leaving a form with unsaved
changes. - Distinguish `Save draft`, `Preview application`,
`Download PDF`, and `Submit request`. - Prevent accidental double
submission. - After submission, show the request ID and next step.

## 11. Application Document Preview

-   Show a preview that closely matches the generated PDF.
-   Clearly label it `Application document — not yet approved` before
    approval.
-   Provide `Download PDF` and `Back to form`.
-   Keep the official format's wording, margins, recipient, signature
    areas, and branding as supplied.
-   Do not apply the website's dark theme to the official PDF.
-   After a revision, show the revision/version and keep prior generated
    versions available to authorized users.
-   Show a separate approved/confirmed label only after all required
    approvals have succeeded.

## 12. Application Progress Timeline

Use a vertical timeline on desktop and mobile: - Submitted. - Forwarded
to the correct authority. - Under review. - Changes requested /
resubmitted (if applicable). - Approved or rejected. - Completed, if
tracked.

Each item can show date/time, actor or authority label, and
applicant-visible message. Current step should be visually prominent,
but do not reveal internal-only notes. Rejected requests should show the
reason if marked applicant-visible.

Status badges should use consistent semantic colors and text: - Draft:
neutral. - Pending review: amber. - Under review: blue. - Changes
requested: orange. - Approved: green. - Rejected: red. -
Cancelled/completed: neutral or muted.

## 13. Forms, Tables, and Admin Panels

### Forms

-   Visible labels, helper text, required indicators, and inline errors.
-   Group related fields into sections.
-   Use searchable selects for long department/room/organization lists.
-   Do not use placeholders as the only label.
-   Confirmation dialogs for irreversible actions.

### Tables

-   Clear headers, row spacing, and predictable sorting.
-   Search and filters above the table.
-   Status, room, applicant, event, date/time, and last updated columns
    where relevant.
-   Row actions in a menu or clearly labeled buttons.
-   Responsive card layout or controlled horizontal scrolling on mobile.
-   Avoid tiny text and overly dense columns.

### Admin forms

-   Group fields: identity, ownership, capacity/location, facilities,
    schedule, workflow, template, status.
-   Make room owner and approval authority explicit.
-   Warn when a room has no valid approver or application template.
-   Explain that ownership changes affect future routing; existing
    requests preserve their saved workflow snapshot unless migrated by
    an authorized process.

## 14. Light and Dark Mode

-   Add a theme toggle with clear accessible label.
-   Respect system theme on first visit, then honor the user's selected
    preference.
-   Use CSS variables/design tokens.
-   Ensure borders and input boundaries remain visible in dark mode.
-   Avoid pure white text on every dark surface; use layered dark
    surfaces.
-   Check chart and calendar colors in both themes.
-   Keep printed/exported official documents independent from UI theme.
-   Test focus, hover, selected, disabled, error, and modal states in
    both themes.

## 15. Responsive Breakpoints

Suggested Tailwind breakpoints: - `sm`: 640px. - `md`: 768px. - `lg`:
1024px. - `xl`: 1280px. - `2xl`: 1536px.

These are guidelines, not rigid rules. Test at narrow widths and with
long room names, long department names, large facility lists, Bangla
text, and browser zoom.

## 16. Accessibility and Motion

-   Aim for WCAG 2.2 AA.
-   Use keyboard navigation and visible focus.
-   Dialogs trap focus correctly and return focus after closing.
-   Ensure all fields have accessible labels.
-   Do not rely on color alone.
-   Provide useful alt text for meaningful room photos.
-   Support reduced-motion preferences.
-   Use motion only to communicate state changes; avoid unnecessary
    animation.
-   Test with keyboard and screen reader basics.

## 17. UI States to Design

Every major screen should have: - Loading/skeleton state. - Empty
state. - Error state with retry or recovery. - Permission-denied
state. - Success confirmation. - Validation error state. -
Offline/network interruption behavior where relevant. - Long-content
state, including long names and many facilities.

## 18. UI/UX Acceptance Checklist

-   A student can find a room quickly using name, department, type,
    capacity, and facility filters.
-   Room cards make capacity, owner, key facilities, and details easy to
    scan.
-   Full facility quantities are clear on the room details page.
-   Availability is understandable without relying only on color.
-   The booking wizard clearly explains where the application will be
    sent.
-   Generated application preview and PDF are separate from final
    approval status.
-   Progress timeline explains the current step and previous decisions.
-   Department administrators see their scope clearly.
-   Super admin pages support system-wide management without confusing
    normal applicants.
-   Light and dark themes are readable and consistent.
-   Mobile pages avoid clipped content and difficult tables.
-   Keyboard navigation and accessible labels work throughout.

## 19. Organization Identity and Permission UX

The interface must prevent accidental or misleading organization representation while staying simple for students.

### Booking mode selection
At the start of the booking flow, show two clear choices:
- **Personal booking** — the applicant requests the room in their own name.
- **Organization booking** — the applicant requests the room on behalf of an organization they are authorized to represent.

Use concise descriptions and avoid suggesting that selecting an organization alone grants permission.

### Organization picker
- Show only organizations returned by the authenticated `available-to-me` API.
- Show the organization name and the user's role, such as `RUET IoT Club · Representative`.
- Do not show a generic dropdown of every organization to every user.
- If no eligible organization is available, show a friendly empty state: `No organizations are available for booking from your account. Ask an authorized organization administrator to add you and grant booking permission.`
- Provide a route to personal booking so the user can continue in their own name when appropriate.

### Application summary
For organization requests, show:
- Organization name.
- Applicant name.
- Authorized role/position.
- A note that the request is submitted on behalf of that organization.

For personal requests, show the student's own name without implying organizational endorsement.

### Membership management
In the authorized management screen, show clear labels for:
- Pending verification.
- Active member.
- Representative.
- Organization administrator.
- Booking permission enabled/disabled.
- Suspended/revoked membership.

Use confirmation dialogs for revocation and role changes. Explain that revoking permission blocks future submissions. Never provide a control that lets an ordinary member grant themselves representative status.

### Error and permission states
If the backend rejects organization booking with `403 Forbidden`, show a plain-language message such as:
`You are not authorized to submit a booking for this organization. Your membership or booking permission may be inactive. Contact the organization's authorized administrator.`
Preserve the rest of the form when safe and let the user switch to personal booking.

### Privacy
Do not expose private organization member lists or student identifiers to users who do not have permission to view them. Use clear status text and icons; do not rely only on color.


## 20. Registration and Verification Experience

The experience should make the difference between email confirmation, student verification, club verification, membership, and booking authorization clear. Do not use one generic “verified” state for all five.

### Sign-up states

- **Email confirmation required:** “Check your university email to confirm your account.” Include resend with cooldown.
- **Email confirmed, student status pending:** account works where policy permits, but the interface must not claim the student identity has been verified.
- **Access restricted:** state the specific missing requirement and provide the next action.

### Club registration tracker

Use a visible stepper: `Submitted → Under review → Changes requested / Verified / Rejected`. A suspended organization has a distinct warning state. Show submission date, last update, reviewer comment for applicant, evidence list, and resubmit action. Internal notes never appear in the applicant view.

### Club member and representative distinctions

In member management, show separate columns for membership status, organization role, booking permission, and permission expiry. A member without booking permission sees “Member — booking permission not granted.” An authorized representative sees the booking permission and expiry date. Use text plus icon/status color; never rely on color alone.

### Booking-mode selector

Use two clear cards or radio options: “Myself (Individual)” and “On behalf of a Club/Organization.” Individual booking must remain available regardless of club membership. Organization mode only lists server-authorized organizations. If the list is empty, show links to “Join an existing club” and “Register a new club.” Do not imply that registering a club immediately enables booking.

### Privacy and trust

Show who can review submitted evidence and why it is required. Never make verification letters or committee lists public by default. Confirm before a user submits or replaces official documents. Explain that the application PDF is not itself an approval.
