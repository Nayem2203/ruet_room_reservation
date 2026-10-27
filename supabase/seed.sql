-- Seed Data: Verified RUET Academic Structure & Starter Facility Catalog
-- Complies strictly with seed-data-rules.md and ruet-research.md
-- All department records marked with needs_admin_review = TRUE and official source URL.

-- 1. Insert 4 Verified RUET Faculties
INSERT INTO public.faculties (id, name, code, is_active)
VALUES
    ('a0000001-0000-0000-0000-000000000001', 'Faculty of Civil Engineering', 'FCE', TRUE),
    ('a0000001-0000-0000-0000-000000000002', 'Faculty of Electrical & Computer Engineering', 'FECE', TRUE),
    ('a0000001-0000-0000-0000-000000000003', 'Faculty of Mechanical Engineering', 'FME', TRUE),
    ('a0000001-0000-0000-0000-000000000004', 'Faculty of Applied Science & Humanities', 'FASH', TRUE)
ON CONFLICT (code) DO NOTHING;

-- 2. Insert 18 Verified RUET Departments (marked needs_admin_review = TRUE)
-- Faculty of Civil Engineering
INSERT INTO public.departments (id, faculty_id, name, code, official_website_url, needs_admin_review, source_url, source_checked_at)
VALUES
    ('b0000001-0000-0000-0000-000000000001', 'a0000001-0000-0000-0000-000000000001', 'Civil Engineering', 'CE', 'https://ruet.ac.bd/department/ce', TRUE, 'https://ruet.ac.bd/faculty', NOW()),
    ('b0000001-0000-0000-0000-000000000002', 'a0000001-0000-0000-0000-000000000001', 'Architecture', 'ARCH', 'https://ruet.ac.bd/department/arch', TRUE, 'https://ruet.ac.bd/faculty', NOW()),
    ('b0000001-0000-0000-0000-000000000003', 'a0000001-0000-0000-0000-000000000001', 'Urban & Regional Planning', 'URP', 'https://ruet.ac.bd/department/urp', TRUE, 'https://ruet.ac.bd/faculty', NOW()),
    ('b0000001-0000-0000-0000-000000000004', 'a0000001-0000-0000-0000-000000000001', 'Building Engineering & Construction Management', 'BECM', 'https://ruet.ac.bd/department/becm', TRUE, 'https://ruet.ac.bd/faculty', NOW())
ON CONFLICT (code) DO NOTHING;

-- Faculty of Electrical & Computer Engineering
INSERT INTO public.departments (id, faculty_id, name, code, official_website_url, needs_admin_review, source_url, source_checked_at)
VALUES
    ('b0000001-0000-0000-0000-000000000005', 'a0000001-0000-0000-0000-000000000002', 'Electrical & Electronic Engineering', 'EEE', 'https://ruet.ac.bd/department/eee', TRUE, 'https://ruet.ac.bd/faculty', NOW()),
    ('b0000001-0000-0000-0000-000000000006', 'a0000001-0000-0000-0000-000000000002', 'Computer Science & Engineering', 'CSE', 'https://ruet.ac.bd/department/cse', TRUE, 'https://ruet.ac.bd/faculty', NOW()),
    ('b0000001-0000-0000-0000-000000000007', 'a0000001-0000-0000-0000-000000000002', 'Electrical & Computer Engineering', 'ECE', 'https://ruet.ac.bd/department/ece', TRUE, 'https://ruet.ac.bd/faculty', NOW()),
    ('b0000001-0000-0000-0000-000000000008', 'a0000001-0000-0000-0000-000000000002', 'Electronics & Telecommunication Engineering', 'ETE', 'https://ruet.ac.bd/department/ete', TRUE, 'https://ruet.ac.bd/faculty', NOW())
ON CONFLICT (code) DO NOTHING;

-- Faculty of Mechanical Engineering
INSERT INTO public.departments (id, faculty_id, name, code, official_website_url, needs_admin_review, source_url, source_checked_at)
VALUES
    ('b0000001-0000-0000-0000-000000000009', 'a0000001-0000-0000-0000-000000000003', 'Mechanical Engineering', 'ME', 'https://ruet.ac.bd/department/me', TRUE, 'https://ruet.ac.bd/faculty', NOW()),
    ('b0000001-0000-0000-0000-000000000010', 'a0000001-0000-0000-0000-000000000003', 'Industrial & Production Engineering', 'IPE', 'https://ruet.ac.bd/department/ipe', TRUE, 'https://ruet.ac.bd/faculty', NOW()),
    ('b0000001-0000-0000-0000-000000000011', 'a0000001-0000-0000-0000-000000000003', 'Glass & Ceramic Engineering', 'GCE', 'https://ruet.ac.bd/department/gce', TRUE, 'https://ruet.ac.bd/faculty', NOW()),
    ('b0000001-0000-0000-0000-000000000012', 'a0000001-0000-0000-0000-000000000003', 'Mechatronics Engineering', 'MTE', 'https://ruet.ac.bd/department/mte', TRUE, 'https://ruet.ac.bd/faculty', NOW()),
    ('b0000001-0000-0000-0000-000000000013', 'a0000001-0000-0000-0000-000000000003', 'Chemical Engineering', 'ChE', 'https://ruet.ac.bd/department/che', TRUE, 'https://ruet.ac.bd/faculty', NOW()),
    ('b0000001-0000-0000-0000-000000000014', 'a0000001-0000-0000-0000-000000000003', 'Materials Science & Engineering', 'MSE', 'https://ruet.ac.bd/department/mse', TRUE, 'https://ruet.ac.bd/faculty', NOW())
ON CONFLICT (code) DO NOTHING;

-- Faculty of Applied Science & Humanities
INSERT INTO public.departments (id, faculty_id, name, code, official_website_url, needs_admin_review, source_url, source_checked_at)
VALUES
    ('b0000001-0000-0000-0000-000000000015', 'a0000001-0000-0000-0000-000000000004', 'Mathematics', 'MATH', 'https://ruet.ac.bd/department/math', TRUE, 'https://ruet.ac.bd/faculty', NOW()),
    ('b0000001-0000-0000-0000-000000000016', 'a0000001-0000-0000-0000-000000000004', 'Physics', 'PHY', 'https://ruet.ac.bd/department/phy', TRUE, 'https://ruet.ac.bd/faculty', NOW()),
    ('b0000001-0000-0000-0000-000000000017', 'a0000001-0000-0000-0000-000000000004', 'Chemistry', 'CHEM', 'https://ruet.ac.bd/department/chem', TRUE, 'https://ruet.ac.bd/faculty', NOW()),
    ('b0000001-0000-0000-0000-000000000018', 'a0000001-0000-0000-0000-000000000004', 'Humanities', 'HUM', 'https://ruet.ac.bd/department/hum', TRUE, 'https://ruet.ac.bd/faculty', NOW())
ON CONFLICT (code) DO NOTHING;

-- 3. Insert Starter Central & Departmental Facility Units
INSERT INTO public.facility_units (id, name, unit_type, is_active)
VALUES
    ('c0000001-0000-0000-0000-000000000001', 'Directorate of Students Welfare (DSW)', 'central', TRUE),
    ('c0000001-0000-0000-0000-000000000002', 'Central Administration / Registrar Office', 'central', TRUE)
ON CONFLICT DO NOTHING;

-- Departmental facility units
INSERT INTO public.facility_units (id, name, unit_type, department_id, is_active)
VALUES
    ('c0000001-0000-0000-0000-000000000003', 'Department of Computer Science & Engineering', 'department', 'b0000001-0000-0000-0000-000000000006', TRUE),
    ('c0000001-0000-0000-0000-000000000004', 'Department of Electrical & Electronic Engineering', 'department', 'b0000001-0000-0000-0000-000000000005', TRUE),
    ('c0000001-0000-0000-0000-000000000005', 'Department of Civil Engineering', 'department', 'b0000001-0000-0000-0000-000000000001', TRUE),
    ('c0000001-0000-0000-0000-000000000006', 'Department of Mechanical Engineering', 'department', 'b0000001-0000-0000-0000-000000000009', TRUE),
    ('c0000001-0000-0000-0000-000000000007', 'Department of Architecture', 'department', 'b0000001-0000-0000-0000-000000000002', TRUE),
    ('c0000001-0000-0000-0000-000000000008', 'Department of Urban & Regional Planning', 'department', 'b0000001-0000-0000-0000-000000000003', TRUE),
    ('c0000001-0000-0000-0000-000000000009', 'Department of Building Engineering & Construction Management', 'department', 'b0000001-0000-0000-0000-000000000004', TRUE),
    ('c0000001-0000-0000-0000-000000000010', 'Department of Electrical & Computer Engineering', 'department', 'b0000001-0000-0000-0000-000000000007', TRUE),
    ('c0000001-0000-0000-0000-000000000011', 'Department of Electronics & Telecommunication Engineering', 'department', 'b0000001-0000-0000-0000-000000000008', TRUE),
    ('c0000001-0000-0000-0000-000000000012', 'Department of Industrial & Production Engineering', 'department', 'b0000001-0000-0000-0000-000000000010', TRUE),
    ('c0000001-0000-0000-0000-000000000013', 'Department of Glass & Ceramic Engineering', 'department', 'b0000001-0000-0000-0000-000000000011', TRUE),
    ('c0000001-0000-0000-0000-000000000014', 'Department of Mechatronics Engineering', 'department', 'b0000001-0000-0000-0000-000000000012', TRUE),
    ('c0000001-0000-0000-0000-000000000015', 'Department of Chemical Engineering', 'department', 'b0000001-0000-0000-0000-000000000013', TRUE),
    ('c0000001-0000-0000-0000-000000000016', 'Department of Materials Science & Engineering', 'department', 'b0000001-0000-0000-0000-000000000014', TRUE),
    ('c0000001-0000-0000-0000-000000000017', 'Department of Mathematics', 'department', 'b0000001-0000-0000-0000-000000000015', TRUE),
    ('c0000001-0000-0000-0000-000000000018', 'Department of Physics', 'department', 'b0000001-0000-0000-0000-000000000016', TRUE),
    ('c0000001-0000-0000-0000-000000000019', 'Department of Chemistry', 'department', 'b0000001-0000-0000-0000-000000000017', TRUE),
    ('c0000001-0000-0000-0000-000000000020', 'Department of Humanities', 'department', 'b0000001-0000-0000-0000-000000000018', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 4. Insert Facility Catalog Items
INSERT INTO public.facility_catalog (name, category, unit_label)
VALUES
    ('Air Conditioning (AC)', 'utility', 'units'),
    ('Multimedia Projector', 'audio_visual', 'units'),
    ('Smart Board / Interactive Display', 'audio_visual', 'units'),
    ('Sound System & PA', 'audio_visual', 'systems'),
    ('Wireless Microphone', 'audio_visual', 'units'),
    ('Whiteboard & Markers', 'furniture', 'boards'),
    ('Desktop Computers / Workstations', 'computing', 'workstations'),
    ('High-Speed Wi-Fi Access Point', 'utility', 'hotspots'),
    ('Power Outlets / Extension Boards', 'utility', 'points'),
    ('Wheelchair Accessible Entrance', 'other', 'access_points')
ON CONFLICT (name) DO NOTHING;

-- 5. Approval Workflows
INSERT INTO public.approval_workflows (id, name, owner_unit_id, is_active)
VALUES
    ('d0000001-0000-0000-0000-000000000001', 'DSW Event Facility Approval', 'c0000001-0000-0000-0000-000000000001', TRUE),
    ('d0000001-0000-0000-0000-000000000002', 'Central Administration Approval', 'c0000001-0000-0000-0000-000000000002', TRUE),
    ('d0000001-0000-0000-0000-000000000003', 'CSE Department Review', 'c0000001-0000-0000-0000-000000000003', TRUE),
    ('d0000001-0000-0000-0000-000000000004', 'EEE Department Review', 'c0000001-0000-0000-0000-000000000004', TRUE),
    ('d0000001-0000-0000-0000-000000000005', 'CE Department Review', 'c0000001-0000-0000-0000-000000000005', TRUE),
    ('d0000001-0000-0000-0000-000000000006', 'ME Department Review', 'c0000001-0000-0000-0000-000000000006', TRUE),
    ('d0000001-0000-0000-0000-000000000007', 'ARCH Department Review', 'c0000001-0000-0000-0000-000000000007', TRUE),
    ('d0000001-0000-0000-0000-000000000008', 'URP Department Review', 'c0000001-0000-0000-0000-000000000008', TRUE),
    ('d0000001-0000-0000-0000-000000000009', 'BECM Department Review', 'c0000001-0000-0000-0000-000000000009', TRUE),
    ('d0000001-0000-0000-0000-000000000010', 'ECE Department Review', 'c0000001-0000-0000-0000-000000000010', TRUE),
    ('d0000001-0000-0000-0000-000000000011', 'ETE Department Review', 'c0000001-0000-0000-0000-000000000011', TRUE),
    ('d0000001-0000-0000-0000-000000000012', 'IPE Department Review', 'c0000001-0000-0000-0000-000000000012', TRUE),
    ('d0000001-0000-0000-0000-000000000013', 'GCE Department Review', 'c0000001-0000-0000-0000-000000000013', TRUE),
    ('d0000001-0000-0000-0000-000000000014', 'MTE Department Review', 'c0000001-0000-0000-0000-000000000014', TRUE),
    ('d0000001-0000-0000-0000-000000000015', 'ChE Department Review', 'c0000001-0000-0000-0000-000000000015', TRUE),
    ('d0000001-0000-0000-0000-000000000016', 'MSE Department Review', 'c0000001-0000-0000-0000-000000000016', TRUE),
    ('d0000001-0000-0000-0000-000000000017', 'MATH Department Review', 'c0000001-0000-0000-0000-000000000017', TRUE),
    ('d0000001-0000-0000-0000-000000000018', 'PHY Department Review', 'c0000001-0000-0000-0000-000000000018', TRUE),
    ('d0000001-0000-0000-0000-000000000019', 'CHEM Department Review', 'c0000001-0000-0000-0000-000000000019', TRUE),
    ('d0000001-0000-0000-0000-000000000020', 'HUM Department Review', 'c0000001-0000-0000-0000-000000000020', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.approval_workflow_steps (workflow_id, step_order, step_name, approver_role_key, is_active)
VALUES
    ('d0000001-0000-0000-0000-000000000001', 1, 'DSW Event Review', 'facility_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000002', 1, 'Central Administration Review', 'super_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000003', 1, 'CSE Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000004', 1, 'EEE Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000005', 1, 'CE Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000006', 1, 'ME Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000007', 1, 'ARCH Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000008', 1, 'URP Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000009', 1, 'BECM Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000010', 1, 'ECE Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000011', 1, 'ETE Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000012', 1, 'IPE Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000013', 1, 'GCE Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000014', 1, 'MTE Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000015', 1, 'ChE Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000016', 1, 'MSE Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000017', 1, 'MATH Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000018', 1, 'PHY Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000019', 1, 'CHEM Review', 'department_admin', TRUE),
    ('d0000001-0000-0000-0000-000000000020', 1, 'HUM Review', 'department_admin', TRUE)
ON CONFLICT (workflow_id, step_order) DO NOTHING;

-- 6. Insert Authentic Verified RUET Rooms
INSERT INTO public.rooms (
    id, room_code, name, description, room_type, building, floor, capacity,
    owner_unit_id, approval_workflow_id, booking_enabled, is_active, cancellation_policy
) VALUES
    ('e0000001-0000-0000-0000-000000000001', 'RUET-AUD-CENTRAL', 'RUET Central Auditorium', 'The premier university auditorium with high-capacity seating for conferences, convocations, orientations, cultural events, and national symposiums.', 'auditorium', 'RUET Central Auditorium Building', 'Ground Floor', 700, 'c0000001-0000-0000-0000-000000000001', 'd0000001-0000-0000-0000-000000000001', TRUE, TRUE, 'Cancellation must be requested at least 48 hours prior to scheduled start time.'),
    ('e0000001-0000-0000-0000-000000000002', 'RUET-VCONF-01', 'Central Video Conference Hall', 'Dedicated video conference hall connected via BdREN high-speed link with smart interactive display and video conferencing equipment for webinars and international seminars.', 'conference_room', 'Academic Building - 1', '1st Floor', 60, 'c0000001-0000-0000-0000-000000000002', 'd0000001-0000-0000-0000-000000000002', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior to scheduled start time.'),
    ('e0000001-0000-0000-0000-000000000003', 'RUET-LIB-SEM', 'Central Library Seminar & Reference Hall', 'Spacious academic seminar and presentation hall with KOHA ILS digital library terminal access and high-speed campus Wi-Fi.', 'seminar_room', 'Central Library Building', '1st Floor', 120, 'c0000001-0000-0000-0000-000000000002', 'd0000001-0000-0000-0000-000000000002', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior to scheduled start time.'),
    ('e0000001-0000-0000-0000-000000000004', 'RUET-ADMIN-CONF', 'Administrative Council Conference Room', 'Executive conference room for university academic council, syndicate meetings, and official administrative hearings.', 'conference_room', 'Administrative Building (East Block)', '1st Floor', 45, 'c0000001-0000-0000-0000-000000000002', 'd0000001-0000-0000-0000-000000000002', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior to scheduled start time.'),
    ('e0000001-0000-0000-0000-000000000005', 'CSE-SEM-301', 'CSE Department Seminar Room', 'Departmental seminar room equipped with multimedia projector, dual whiteboards, and audio system for thesis defenses and seminars.', 'seminar_room', 'Academic Building - 1', '3rd Floor', 90, 'c0000001-0000-0000-0000-000000000003', 'd0000001-0000-0000-0000-000000000003', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000006', 'CSE-LAB-HPCL', 'High Performance Computing Laboratory (HPCL)', 'State-of-the-art computational lab supporting machine learning research, programming contest training, and high-performance computation.', 'laboratory', 'Academic Building - 1', '3rd Floor', 60, 'c0000001-0000-0000-0000-000000000003', 'd0000001-0000-0000-0000-000000000003', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000007', 'CSE-LAB-SE', 'Software Engineering Laboratory', 'Modern computing lab designed for software engineering sessional courses, agile project reviews, and group hackathons.', 'laboratory', 'Academic Building - 1', '2nd Floor', 45, 'c0000001-0000-0000-0000-000000000003', 'd0000001-0000-0000-0000-000000000003', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000008', 'EEE-SEM-201', 'EEE Department Seminar Hall', 'Equipped with sound system, multimedia projector, and central air conditioning for engineering workshops and guest lectures.', 'seminar_room', 'Academic Building - 2', '2nd Floor', 100, 'c0000001-0000-0000-0000-000000000004', 'd0000001-0000-0000-0000-000000000004', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000009', 'EEE-LAB-COMP', 'EEE Simulation & Computing Lab', 'Specialized simulation lab configured with MATLAB, ETAP, and PSPICE workstation environments.', 'laboratory', 'Academic Building - 2', '1st Floor', 50, 'c0000001-0000-0000-0000-000000000004', 'd0000001-0000-0000-0000-000000000004', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000010', 'CE-SEM-101', 'Civil Engineering Seminar Room', 'Large departmental seminar room in Academic Building 4 featuring PA audio system and projection facilities.', 'seminar_room', 'Academic Building - 4', '1st Floor', 120, 'c0000001-0000-0000-0000-000000000005', 'd0000001-0000-0000-0000-000000000005', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000011', 'ME-SEM-201', 'Mechanical Engineering Seminar Hall', 'Furnished seminar hall with air conditioning, audio system, and multimedia projector for mechanical engineering lectures and events.', 'seminar_room', 'Mechanical Engineering Building', '2nd Floor', 110, 'c0000001-0000-0000-0000-000000000006', 'd0000001-0000-0000-0000-000000000006', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000012', 'ARCH-JURY-301', 'Architecture Design Jury Room', 'Spacious studio hall equipped with pin-up display panels, studio lighting, and presentation screens for architectural juries and exhibitions.', 'jury_room', 'Academic Building - 5', '3rd Floor', 80, 'c0000001-0000-0000-0000-000000000007', 'd0000001-0000-0000-0000-000000000007', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000013', 'URP-SEM-201', 'URP Studio & Seminar Room', 'Urban planning studio space with GIS workstation access and presentation facilities for planning workshops.', 'seminar_room', 'Academic Building - 4', '2nd Floor', 60, 'c0000001-0000-0000-0000-000000000008', 'd0000001-0000-0000-0000-000000000008', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000014', 'BECM-LAB-101', 'BECM CAD & Project Laboratory', 'Engineering lab outfitted with AutoCAD, ETABS, and construction management modeling software.', 'laboratory', 'Academic Building - 4', 'Ground Floor', 45, 'c0000001-0000-0000-0000-000000000009', 'd0000001-0000-0000-0000-000000000009', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000015', 'ECE-SEM-101', 'ECE Department Seminar Hall', 'Dedicated seminar room for Electrical and Computer Engineering defenses and academic seminars.', 'seminar_room', 'Academic Building - 1', '1st Floor', 80, 'c0000001-0000-0000-0000-000000000010', 'd0000001-0000-0000-0000-000000000010', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000016', 'ETE-SEM-202', 'ETE Department Seminar Room', 'Electronics and Telecommunication seminar hall in Academic Building 1 for student presentations.', 'seminar_room', 'Academic Building - 1', '2nd Floor', 70, 'c0000001-0000-0000-0000-000000000011', 'd0000001-0000-0000-0000-000000000011', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000017', 'IPE-SEM-101', 'IPE Department Seminar Room', 'Industrial and Production Engineering presentation room with projection system.', 'seminar_room', 'Mechanical Engineering Building', '3rd Floor', 70, 'c0000001-0000-0000-0000-000000000012', 'd0000001-0000-0000-0000-000000000012', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000018', 'MTE-LAB-AICSL', 'AI & Control Systems Lab (AICSL)', 'Advanced robotics and control system laboratory equipped with pneumatic, hydraulic, and micro-controller training modules.', 'laboratory', 'Academic Building - 3', '1st Floor', 45, 'c0000001-0000-0000-0000-000000000014', 'd0000001-0000-0000-0000-000000000014', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000019', 'GCE-SEM-201', 'GCE Seminar Room', 'Glass & Ceramic Engineering departmental presentation hall in Academic Building 3.', 'seminar_room', 'Academic Building - 3', '2nd Floor', 60, 'c0000001-0000-0000-0000-000000000013', 'd0000001-0000-0000-0000-000000000013', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000020', 'CHE-SEM-101', 'Chemical Engineering Seminar Room', 'Chemical Engineering defense and seminar room in Mechanical Engineering Building.', 'seminar_room', 'Mechanical Engineering Building', '4th Floor', 60, 'c0000001-0000-0000-0000-000000000015', 'd0000001-0000-0000-0000-000000000015', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000021', 'MSE-SEM-101', 'Materials Science Seminar Room', 'Materials Science & Engineering seminar room in Academic Building 3.', 'seminar_room', 'Academic Building - 3', '3rd Floor', 50, 'c0000001-0000-0000-0000-000000000016', 'd0000001-0000-0000-0000-000000000016', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000022', 'MATH-SEM-101', 'Mathematics Seminar Room', 'Mathematics departmental seminar hall in Administrative Building East Block.', 'seminar_room', 'Administrative Building (East Block)', '2nd Floor', 60, 'c0000001-0000-0000-0000-000000000017', 'd0000001-0000-0000-0000-000000000017', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000023', 'PHY-SEM-101', 'Physics Department Seminar Room', 'Physics seminar room in Administrative Building East Block.', 'seminar_room', 'Administrative Building (East Block)', '3rd Floor', 60, 'c0000001-0000-0000-0000-000000000018', 'd0000001-0000-0000-0000-000000000018', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000024', 'CHEM-SEM-101', 'Chemistry Department Seminar Room', 'Chemistry departmental seminar room in Administrative Building East Block.', 'seminar_room', 'Administrative Building (East Block)', '3rd Floor', 60, 'c0000001-0000-0000-0000-000000000019', 'd0000001-0000-0000-0000-000000000019', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.'),
    ('e0000001-0000-0000-0000-000000000025', 'HUM-LAB-101', 'Language & Communication Lab', 'Interactive language and communication laboratory in Administrative Building East Block.', 'laboratory', 'Administrative Building (East Block)', '1st Floor', 50, 'c0000001-0000-0000-0000-000000000020', 'd0000001-0000-0000-0000-000000000020', TRUE, TRUE, 'Cancellation must be requested at least 24 hours prior.')
ON CONFLICT (room_code) DO NOTHING;

