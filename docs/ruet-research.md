# RUET Research Notes and Seed-Data Guidance

**Purpose:** Give Antigravity verified public starting points for a RUET-only implementation. This is not an official RUET policy document. Public pages can change; re-check them before launch.

## 1. University identity and public contact

- Official website: https://www.ruet.ac.bd/
- RUET's public website identifies the university as Rajshahi University of Engineering & Technology and gives the campus address as Kazla, Rajshahi-6204, Bangladesh.
- Official website: https://ruet.ac.bd/faculty
- Public RUET pages describe four faculties. Department naming and grouping should be rechecked against the current live official pages before importing as canonical values.

## 2. Faculty and department seed candidates

The official RUET faculty pages and public curriculum materials list these department names as candidates for initial seed data:

- Faculty of Civil Engineering: Civil Engineering (CE), Architecture (Arch), Urban & Regional Planning (URP), Building Engineering & Construction Management (BECM).
- Faculty of Electrical & Computer Engineering: Electrical & Electronic Engineering (EEE), Computer Science & Engineering (CSE), Electrical & Computer Engineering (ECE), Electronics & Telecommunication Engineering (ETE).
- Faculty of Mechanical Engineering: Mechanical Engineering (ME), Industrial & Production Engineering (IPE), Glass & Ceramic Engineering (GCE), Mechatronics Engineering (MTE), Chemical Engineering (ChE), Materials Science & Engineering (MSE).
- Faculty of Applied Science & Humanities: Mathematics, Physics, Chemistry, Humanities.

Important: public sources may vary in the spelling/grouping of departments (for example, “Glass & Ceramic Engineering” versus newer or alternative naming such as “Ceramic & Metallurgical Engineering”). Do not silently merge or rename entries. Import as draft candidates, include source URL and `needs_admin_review=true`, and ask an authorized RUET administrator to confirm canonical display name/code before production use. Some departments/institutes may offer only postgraduate study; a room directory still may need them as room-owning units if RUET confirms this.

Primary sources:
- RUET official home/departments: https://www.ruet.ac.bd/
- RUET official faculty page: https://ruet.ac.bd/faculty
- RUET public postgraduate curriculum PDF: https://ruet.ac.bd/public/storage/files/pg-curriculum-2025_1745753705.pdf

## 3. Central facilities and DSW

Official DSW website: https://dsw.ruet.ac.bd/

The public DSW page describes support for student activities and clubs, and logistics/allocation for the Auditorium, Cafeteria, Central field, and other facilities for events organized by clubs, societies, and departments.

Implementation guidance:
- Create configurable facility-owner units for central facilities.
- Treat DSW as a candidate central event-logistics owner/approver only where RUET confirms that responsibility.
- Do not assume DSW verifies every club, owns every central room, or approves every booking type.
- Ask RUET to confirm ownership and workflows for auditorium, cafeteria/event spaces, central conference/seminar rooms, innovation hub, labs, classrooms, jury rooms, and other special spaces.

## 4. Existing RUET online services

RUET public online-services page: https://www.ruet.ac.bd/page/online-services

The public page describes a RUET Student Portal with universal login facilities for students, provosts, hall staff, and department offices, as well as other university online services. This suggests that an official identity integration may exist, but no integration endpoint/API contract was verified for this project.

Implementation guidance:
- Use Supabase Auth for the initial app identity unless RUET provides an approved SSO/API integration.
- Do not scrape, reverse engineer, or assume credentials can be shared with another RUET portal.
- Ask the RUET ICT Cell/authorized office whether approved SSO or student-status verification is available before production.
- If no integration is available, keep institutional verification as a separate manual review process.

## 5. Information not verified publicly for this project

Do not invent any of the following:

- Complete list of bookable rooms and room codes.
- Capacity, equipment quantities, condition, accessibility, or timetable for each room.
- Current authority for each room and each booking category.
- Exact club registration/recognition process and which office verifies each club.
- Official application form templates and required signatures.
- University email domain rules or exact student email format.
- Whether student identity can be checked programmatically.
- Booking lead times, event restrictions, cancellation fees, or other policy rules.

These must be provided or confirmed by RUET. The app should make them configurable and keep production booking disabled until the required values are approved.

## 6. RUET admin discovery checklist

Before production, meet the authorized RUET stakeholders and confirm:

1. Canonical faculty/department/institute names and codes.
2. Which unit owns each room/facility.
3. Who may request and who approves each room category.
4. Club verification authority and evidence requirements by organization type.
5. Who can approve current committee lists and representative permissions.
6. Official forms and their version/effective dates.
7. Email domain policy and any approved SSO/student-status API.
8. Availability rules, blackout dates, buffers, maximum durations, and cancellation policy.
9. Public vs private room details and data retention policy.
10. Official brand assets, logo usage, support contacts, and accessibility requirements.

## 7. Source list

- RUET official website: https://www.ruet.ac.bd/
- RUET faculties: https://ruet.ac.bd/faculty
- RUET Directorate of Students' Welfare: https://dsw.ruet.ac.bd/
- RUET online services: https://www.ruet.ac.bd/page/online-services
- RUET postgraduate curriculum (public PDF): https://ruet.ac.bd/public/storage/files/pg-curriculum-2025_1745753705.pdf
