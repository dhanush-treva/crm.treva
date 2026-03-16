-- ============================================================
-- Migration 003: Floors, Sections, Dining Tables, Guests, Reservations
-- Run this in Supabase SQL Editor.
-- Works with the restaurants / restaurant_users schema.
-- ============================================================

-- ── 1. FLOORS ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS floors (
  id            BIGSERIAL PRIMARY KEY,
  restaurant_id BIGINT      NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name          TEXT        NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 2. SECTIONS ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sections (
  id            BIGSERIAL PRIMARY KEY,
  restaurant_id BIGINT      NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  floor_id      BIGINT      NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
  name          TEXT        NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 3. DINING TABLES ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS dining_tables (
  id            BIGSERIAL PRIMARY KEY,
  restaurant_id BIGINT      NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  section_id    BIGINT      NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  code          TEXT        NOT NULL,       -- e.g. "T1", "B2"
  capacity      INT         NOT NULL DEFAULT 4,
  status        TEXT        NOT NULL DEFAULT 'available'
                            CHECK (status IN ('available','occupied','reserved','cleaning')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 4. GUESTS (CRM) ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS guests (
  id             BIGSERIAL PRIMARY KEY,
  restaurant_id  BIGINT      NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name           TEXT,
  phone          TEXT        NOT NULL,
  email          TEXT,
  loyalty_points INT         NOT NULL DEFAULT 0,
  total_visits   INT         NOT NULL DEFAULT 0,
  total_spent    NUMERIC(12,2) NOT NULL DEFAULT 0,
  notes          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(restaurant_id, phone)
);

-- ── 5. RESERVATIONS ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reservations (
  id               BIGSERIAL PRIMARY KEY,
  restaurant_id    BIGINT      NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  guest_id         BIGINT      REFERENCES guests(id) ON DELETE SET NULL,
  table_id         BIGINT      REFERENCES dining_tables(id) ON DELETE SET NULL,
  pax              INT         NOT NULL DEFAULT 2,
  reservation_time TIMESTAMPTZ NOT NULL,
  source           TEXT        DEFAULT 'Walk-in',
  status           TEXT        NOT NULL DEFAULT 'pending'
                               CHECK (status IN ('pending','confirmed','seated','cancelled','no-show','late','completed')),
  notes            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── INDEXES ───────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_floors_restaurant      ON floors(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_sections_restaurant    ON sections(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_sections_floor         ON sections(floor_id);
CREATE INDEX IF NOT EXISTS idx_dining_tables_restaurant ON dining_tables(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_dining_tables_section  ON dining_tables(section_id);
CREATE INDEX IF NOT EXISTS idx_guests_restaurant      ON guests(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_reservations_restaurant ON reservations(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_reservations_time      ON reservations(reservation_time);

-- ── ROW LEVEL SECURITY ────────────────────────────────────────────────────────
ALTER TABLE floors         ENABLE ROW LEVEL SECURITY;
ALTER TABLE sections       ENABLE ROW LEVEL SECURITY;
ALTER TABLE dining_tables  ENABLE ROW LEVEL SECURITY;
ALTER TABLE guests         ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservations   ENABLE ROW LEVEL SECURITY;

-- Owners can manage their own restaurant's rows
CREATE POLICY "owner_floors" ON floors
  FOR ALL USING (
    restaurant_id IN (SELECT id FROM restaurants WHERE id IN (
      SELECT restaurant_id FROM restaurant_users WHERE user_id = auth.uid()
    ))
  );

CREATE POLICY "owner_sections" ON sections
  FOR ALL USING (
    restaurant_id IN (SELECT id FROM restaurants WHERE id IN (
      SELECT restaurant_id FROM restaurant_users WHERE user_id = auth.uid()
    ))
  );

CREATE POLICY "owner_dining_tables" ON dining_tables
  FOR ALL USING (
    restaurant_id IN (SELECT id FROM restaurants WHERE id IN (
      SELECT restaurant_id FROM restaurant_users WHERE user_id = auth.uid()
    ))
  );

CREATE POLICY "owner_guests" ON guests
  FOR ALL USING (
    restaurant_id IN (SELECT id FROM restaurants WHERE id IN (
      SELECT restaurant_id FROM restaurant_users WHERE user_id = auth.uid()
    ))
  );

CREATE POLICY "owner_reservations" ON reservations
  FOR ALL USING (
    restaurant_id IN (SELECT id FROM restaurants WHERE id IN (
      SELECT restaurant_id FROM restaurant_users WHERE user_id = auth.uid()
    ))
  );

-- Staff (phone login — anon role) can read & update tables and reservations
CREATE POLICY "anon_read_dining_tables" ON dining_tables FOR SELECT USING (true);
CREATE POLICY "anon_update_dining_tables" ON dining_tables FOR UPDATE USING (true);
CREATE POLICY "anon_read_floors" ON floors FOR SELECT USING (true);
CREATE POLICY "anon_read_sections" ON sections FOR SELECT USING (true);
CREATE POLICY "anon_read_reservations" ON reservations FOR SELECT USING (true);
CREATE POLICY "anon_write_reservations" ON reservations FOR INSERT WITH CHECK (true);
CREATE POLICY "anon_update_reservations" ON reservations FOR UPDATE USING (true);
CREATE POLICY "anon_read_guests" ON guests FOR SELECT USING (true);
CREATE POLICY "anon_write_guests" ON guests FOR INSERT WITH CHECK (true);
