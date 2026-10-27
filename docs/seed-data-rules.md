# RUET Initial Seed Data Rules

This file is a policy for seed data, not a final SQL seed.

- Every imported faculty/department candidate must include `source_url`, `source_checked_at`, and `needs_admin_review=true` until reviewed.
- Do not insert room records from assumptions, example names, images, or generic website mentions.
- Do not assign approval authority based only on a room's name or department prefix.
- Do not mark any organization verified from public web mentions alone; organization-specific evidence and an authorized reviewer are required.
- Do not set a real person's account as Super Admin in seed data. Bootstrap the first admin through a documented secure server-side process.
- Do not set any room `booking_enabled=true` until an authorized RUET admin confirms owner, policy, availability, and approval workflow.
