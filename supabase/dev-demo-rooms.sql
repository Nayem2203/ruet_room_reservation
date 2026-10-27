-- DEV / TEST ONLY. Not part of seed.sql and never to be run in production.
-- These are placeholder rooms so the booking flow can be tried locally.
-- They are NOT real RUET rooms. Real inventory is added by an admin at /admin/rooms.

-- Approval workflows (one step each, owned by the room's unit)
INSERT INTO public.approval_workflows (id, name, owner_unit_id)
VALUES
    ('d0000001-0000-0000-0000-000000000001', 'Demo: DSW approval', 'c0000001-0000-0000-0000-000000000001'),
    ('d0000001-0000-0000-0000-000000000002', 'Demo: CSE department approval', 'c0000001-0000-0000-0000-000000000003')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.approval_workflow_steps (workflow_id, step_order, step_name, approver_role_key)
VALUES
    ('d0000001-0000-0000-0000-000000000001', 1, 'DSW review', 'facility_admin'),
    ('d0000001-0000-0000-0000-000000000002', 1, 'Department review', 'department_admin')
ON CONFLICT (workflow_id, step_order) DO NOTHING;

-- Rooms
INSERT INTO public.rooms (
    id, room_code, name, description, room_type, building, floor, capacity,
    owner_unit_id, approval_workflow_id, booking_enabled, cancellation_policy
)
VALUES
    ('e0000001-0000-0000-0000-000000000001', 'DEMO-AUD-01', 'Demo Auditorium',
     'Placeholder record for testing. Not a real RUET room.', 'auditorium', 'Demo Building A', 'Ground', 500,
     'c0000001-0000-0000-0000-000000000001', 'd0000001-0000-0000-0000-000000000001', TRUE,
     'Cancel at least 24 hours before the start time.'),
    ('e0000001-0000-0000-0000-000000000002', 'DEMO-SEM-01', 'Demo Seminar Room',
     'Placeholder record for testing. Not a real RUET room.', 'seminar_room', 'Demo Building B', '2nd', 80,
     'c0000001-0000-0000-0000-000000000003', 'd0000001-0000-0000-0000-000000000002', TRUE,
     'Cancel at least 12 hours before the start time.'),
    ('e0000001-0000-0000-0000-000000000003', 'DEMO-LAB-01', 'Demo Computer Lab',
     'Placeholder record for testing. Not a real RUET room.', 'laboratory', 'Demo Building B', '3rd', 40,
     'c0000001-0000-0000-0000-000000000003', 'd0000001-0000-0000-0000-000000000002', TRUE, NULL)
ON CONFLICT (room_code) DO NOTHING;

-- Facilities
INSERT INTO public.room_facilities (room_id, facility_id, quantity)
SELECT r.id, f.id, q.qty
FROM (VALUES
    ('DEMO-AUD-01', 'Air Conditioning (AC)', 6),
    ('DEMO-AUD-01', 'Sound System & PA', 1),
    ('DEMO-AUD-01', 'Wireless Microphone', 4),
    ('DEMO-AUD-01', 'Multimedia Projector', 2),
    ('DEMO-SEM-01', 'Air Conditioning (AC)', 2),
    ('DEMO-SEM-01', 'Multimedia Projector', 1),
    ('DEMO-SEM-01', 'Whiteboard & Markers', 2),
    ('DEMO-LAB-01', 'Desktop Computers / Workstations', 40),
    ('DEMO-LAB-01', 'High-Speed Wi-Fi Access Point', 2)
) AS q(room_code, facility_name, qty)
JOIN public.rooms r ON r.room_code = q.room_code
JOIN public.facility_catalog f ON f.name = q.facility_name
ON CONFLICT (room_id, facility_id) DO NOTHING;

-- Weekly availability: Sunday to Thursday, 08:00 to 20:00 (day_of_week 0 = Sunday)
INSERT INTO public.room_availability_rules (room_id, day_of_week, start_time, end_time)
SELECT r.id, d, TIME '08:00', TIME '20:00'
FROM public.rooms r, generate_series(0, 4) AS d
WHERE r.room_code LIKE 'DEMO-%'
  AND NOT EXISTS (
      SELECT 1 FROM public.room_availability_rules x WHERE x.room_id = r.id AND x.day_of_week = d
  );
