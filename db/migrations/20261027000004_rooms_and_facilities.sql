-- Migration: 20261027000004_rooms_and_facilities.sql
-- Description: Room directory, facility catalog, room facilities inventory, schedules, and blocks

-- 1. Facility Catalog (Reusable facility definitions)
CREATE TABLE IF NOT EXISTS public.facility_catalog (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL CHECK (category IN (
        'audio_visual',
        'furniture',
        'utility',
        'computing',
        'other'
    )),
    unit_label TEXT NOT NULL DEFAULT 'units',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Rooms
CREATE TABLE IF NOT EXISTS public.rooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT,
    room_type TEXT NOT NULL CHECK (room_type IN (
        'classroom',
        'seminar_room',
        'conference_room',
        'exam_hall',
        'laboratory',
        'jury_room',
        'auditorium',
        'event_space',
        'other'
    )),
    building TEXT NOT NULL,
    floor TEXT NOT NULL,
    map_location TEXT,
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    owner_unit_id UUID NOT NULL REFERENCES public.facility_units(id) ON DELETE RESTRICT,
    approval_workflow_id UUID, -- References approval_workflows(id), linked in migration 005
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'authenticated', 'private')),
    booking_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    min_duration_minutes INTEGER NOT NULL DEFAULT 30,
    max_duration_minutes INTEGER NOT NULL DEFAULT 480,
    buffer_before_minutes INTEGER NOT NULL DEFAULT 0,
    buffer_after_minutes INTEGER NOT NULL DEFAULT 0,
    advance_booking_days INTEGER NOT NULL DEFAULT 30,
    cancellation_policy TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Room Facilities (Per-room inventory quantities & condition)
CREATE TABLE IF NOT EXISTS public.room_facilities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    facility_id UUID NOT NULL REFERENCES public.facility_catalog(id) ON DELETE RESTRICT,
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 0),
    notes TEXT,
    condition_status TEXT NOT NULL DEFAULT 'operational' CHECK (condition_status IN (
        'operational',
        'degraded',
        'non_functional'
    )),
    last_verified_at TIMESTAMPTZ,
    verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_room_facility UNIQUE (room_id, facility_id)
);

-- 4. Room Availability Rules (Weekly recurring schedules)
CREATE TABLE IF NOT EXISTS public.room_availability_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sunday, 6=Saturday
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    effective_from DATE,
    effective_until DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_availability_time CHECK (end_time > start_time)
);

-- 5. Room Blocks (Maintenance, exams, university events, manual locks)
CREATE TABLE IF NOT EXISTS public.room_blocks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    start_at TIMESTAMPTZ NOT NULL,
    end_at TIMESTAMPTZ NOT NULL,
    reason TEXT NOT NULL,
    block_type TEXT NOT NULL CHECK (block_type IN (
        'maintenance',
        'exam',
        'university_event',
        'manual_block'
    )),
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_block_time CHECK (end_at > start_at)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_rooms_owner_unit_id ON public.rooms(owner_unit_id);
CREATE INDEX IF NOT EXISTS idx_rooms_room_type ON public.rooms(room_type);
CREATE INDEX IF NOT EXISTS idx_rooms_capacity ON public.rooms(capacity);
CREATE INDEX IF NOT EXISTS idx_rooms_booking_enabled ON public.rooms(booking_enabled);
CREATE INDEX IF NOT EXISTS idx_room_facilities_room_id ON public.room_facilities(room_id);
CREATE INDEX IF NOT EXISTS idx_room_availability_room_day ON public.room_availability_rules(room_id, day_of_week);
CREATE INDEX IF NOT EXISTS idx_room_blocks_room_time ON public.room_blocks(room_id, start_at, end_at);
