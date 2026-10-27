# RUET Room Booking System — Specification Pack

This folder contains the implementation-ready specification for a RUET-specific room booking and management system.

## Read in this order

1. `README.md` — document index and source-of-truth rules.
2. `details.md` — product requirements and acceptance criteria.
3. `ruet-research.md` — official public RUET sources and facts that still require institutional confirmation.
4. `ui-ux.md` — design system, interactions, and status states.
5. `frontend.md` — pages, components, frontend structure, and UX behavior.
6. `backend.md` — Supabase/PostgreSQL schema, RLS, auth, APIs, permissions, booking conflicts, documents, and tests.
7. `phases.md` — the four implementation phases Antigravity must follow.

## Chosen stack

- Next.js App Router + TypeScript
- React + Tailwind CSS + shadcn/ui
- Supabase Auth
- PostgreSQL through Supabase
- Supabase Storage with private buckets
- SQL migrations, RLS, Zod validation, Vitest, Playwright

MongoDB/Mongoose is not part of the chosen architecture.

## Key product rule

A user has one personal account and can book for themselves. They can book on behalf of a club only when the organization is verified, their membership is active, and an authorized reviewer has explicitly granted booking permission. Email confirmation, student verification, organization verification, membership, and booking permission are different states.

## Important RUET caveat

The documents use official public RUET pages for initial faculty/department and central-facility context. They do not claim that the full room inventory, approval chain, club recognition policy, email domain policy, or official forms are publicly verified. These must be confirmed by authorized RUET staff. Never fabricate them or enable real bookings before they are configured.

## Instructions for Antigravity

Follow `phases.md` in order. Complete and test one phase, provide a report, and wait for approval before starting the next phase. Do not implement Phase 1/2/3 early while Phase 0 acceptance criteria are failing.
