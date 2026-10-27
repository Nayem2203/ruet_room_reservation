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
    ('c0000001-0000-0000-0000-000000000006', 'Department of Mechanical Engineering', 'department', 'b0000001-0000-0000-0000-000000000009', TRUE)
ON CONFLICT DO NOTHING;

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
