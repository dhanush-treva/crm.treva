-- ============================================================
-- TrevaOS — Full Database Schema
-- Run this entire file in Supabase SQL Editor
-- ============================================================

-- Enable pgcrypto for PIN hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================
-- 1. OUTLETS
-- ============================================================
CREATE TABLE outlets (
  id              BIGSERIAL PRIMARY KEY,
  name            TEXT        NOT NULL,
  address         TEXT,
  city            TEXT,
  type            TEXT        NOT NULL DEFAULT 'Fine Dining',
  status          TEXT        NOT NULL DEFAULT 'open'
                              CHECK (status IN ('open','pre-open','closed')),
  currency        TEXT        NOT NULL DEFAULT 'INR',
  timezone        TEXT        NOT NULL DEFAULT 'Asia/Kolkata',
  service_charge  NUMERIC(5,2) DEFAULT 10,
  gstin           TEXT,
  phone           TEXT,
  email           TEXT,
  logo_url        TEXT,
  owner_id        UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 2. STAFF
-- ============================================================
CREATE TABLE staff (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  name            TEXT        NOT NULL,
  role            TEXT        NOT NULL
                              CHECK (role IN ('Admin','Manager','Captain','Steward','Cashier','Chef','Bartender')),
  section         TEXT,
  avatar          TEXT,                      -- 2-letter initials
  pin_hash        TEXT        NOT NULL,      -- bcrypt via pgcrypto
  emp_id          TEXT,                      -- e.g. EMP0001
  phone           TEXT,
  email           TEXT,
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
  auth_user_id    UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 3. RESTAURANT TABLES
-- ============================================================
CREATE TABLE restaurant_tables (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  number          TEXT        NOT NULL,      -- "T1", "T2", "B1" etc.
  section         TEXT        NOT NULL DEFAULT 'Main',
  capacity        INT         NOT NULL DEFAULT 4,
  status          TEXT        NOT NULL DEFAULT 'available'
                              CHECK (status IN ('available','occupied','reserved','cleaning')),
  master_table_id BIGINT      REFERENCES restaurant_tables(id),  -- for merged tables
  shape           TEXT        DEFAULT 'rect' CHECK (shape IN ('rect','round')),
  pos_x           INT         DEFAULT 0,
  pos_y           INT         DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 4. MENU CATEGORIES
-- ============================================================
CREATE TABLE menu_categories (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  name            TEXT        NOT NULL,
  destination     TEXT        NOT NULL DEFAULT 'KITCHEN'
                              CHECK (destination IN ('KITCHEN','BAR')),
  sort_order      INT         DEFAULT 0,
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 5. MENU ITEMS
-- ============================================================
CREATE TABLE menu_items (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  category_id     BIGINT      REFERENCES menu_categories(id) ON DELETE SET NULL,
  name            TEXT        NOT NULL,
  description     TEXT,
  price           NUMERIC(10,2) NOT NULL DEFAULT 0,
  tax_rate        NUMERIC(5,2)  NOT NULL DEFAULT 5,   -- 5% food, 18% bar
  is_veg          BOOLEAN     NOT NULL DEFAULT TRUE,
  is_available    BOOLEAN     NOT NULL DEFAULT TRUE,
  image_url       TEXT,
  kot_route       TEXT        NOT NULL DEFAULT 'kitchen'
                              CHECK (kot_route IN ('kitchen','bar','both')),
  sort_order      INT         DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 6. MODIFIER GROUPS + MODIFIERS
-- ============================================================
CREATE TABLE modifier_groups (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  name            TEXT        NOT NULL,      -- "Spice Level", "Add-ons"
  min_select      INT         DEFAULT 0,
  max_select      INT         DEFAULT 1,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE modifiers (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  modifier_group_id BIGINT    REFERENCES modifier_groups(id) ON DELETE CASCADE,
  name            TEXT        NOT NULL,
  price_adjustment NUMERIC(10,2) DEFAULT 0,
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 7. GUESTS (CRM)
-- ============================================================
CREATE TABLE guests (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  name            TEXT,
  phone           TEXT        NOT NULL,
  email           TEXT,
  loyalty_points  INT         NOT NULL DEFAULT 0,
  total_visits    INT         NOT NULL DEFAULT 0,
  total_spent     NUMERIC(12,2) NOT NULL DEFAULT 0,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(outlet_id, phone)
);

-- ============================================================
-- 8. ORDERS
-- ============================================================
CREATE TABLE orders (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  order_num       INT         NOT NULL,      -- sequential per outlet per day
  order_type      TEXT        NOT NULL DEFAULT 'Dine In'
                              CHECK (order_type IN ('Dine In','Delivery','Pickup','Online')),
  table_id        BIGINT      REFERENCES restaurant_tables(id) ON DELETE SET NULL,
  table_name      TEXT,
  table_section   TEXT,
  staff_id        BIGINT      REFERENCES staff(id) ON DELETE SET NULL,
  captain_name    TEXT,
  captain_role    TEXT,
  guest_id        BIGINT      REFERENCES guests(id) ON DELETE SET NULL,
  customer_name   TEXT,
  customer_phone  TEXT,
  pax             INT         NOT NULL DEFAULT 1,
  status          TEXT        NOT NULL DEFAULT 'active'
                              CHECK (status IN ('active','kot-fired','billed','paid','cancelled','void')),
  channel         TEXT        DEFAULT 'pos',
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 9. KOTs (Kitchen / Bar Order Tickets)
-- ============================================================
CREATE TABLE kots (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  order_id        BIGINT      NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  kot_num         INT         NOT NULL,      -- sequential per outlet per day
  kot_type        TEXT        NOT NULL DEFAULT 'KOT'
                              CHECK (kot_type IN ('KOT','BOT')),
  destination     TEXT        NOT NULL DEFAULT 'KITCHEN'
                              CHECK (destination IN ('KITCHEN','BAR')),
  status          TEXT        NOT NULL DEFAULT 'PENDING'
                              CHECK (status IN ('PENDING','IN_PROGRESS','DONE','VOID')),
  staff_id        BIGINT      REFERENCES staff(id) ON DELETE SET NULL,
  fired_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  done_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 10. KOT ITEMS
-- ============================================================
CREATE TABLE kot_items (
  id              BIGSERIAL PRIMARY KEY,
  kot_id          BIGINT      NOT NULL REFERENCES kots(id) ON DELETE CASCADE,
  menu_item_id    BIGINT      REFERENCES menu_items(id) ON DELETE SET NULL,
  name            TEXT        NOT NULL,      -- snapshot of name at time of order
  quantity        INT         NOT NULL DEFAULT 1,
  unit_price      NUMERIC(10,2) NOT NULL DEFAULT 0,
  modifiers       JSONB       DEFAULT '[]',
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 11. BILLS
-- ============================================================
CREATE TABLE bills (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  order_id        BIGINT      NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  bill_num        INT         NOT NULL,
  subtotal        NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  service_charge  NUMERIC(12,2) NOT NULL DEFAULT 0,
  cgst            NUMERIC(12,2) NOT NULL DEFAULT 0,
  sgst            NUMERIC(12,2) NOT NULL DEFAULT 0,
  grand_total     NUMERIC(12,2) NOT NULL DEFAULT 0,
  round_off       NUMERIC(6,2)  NOT NULL DEFAULT 0,
  status          TEXT        NOT NULL DEFAULT 'draft'
                              CHECK (status IN ('draft','printed','paid','void')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 12. SUB-BILLS (split billing)
-- ============================================================
CREATE TABLE sub_bills (
  id              BIGSERIAL PRIMARY KEY,
  bill_id         BIGINT      NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
  label           TEXT        NOT NULL,
  items           JSONB       NOT NULL DEFAULT '[]',
  subtotal        NUMERIC(12,2) NOT NULL DEFAULT 0,
  is_paid         BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 13. PAYMENTS
-- ============================================================
CREATE TABLE payments (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  bill_id         BIGINT      NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
  order_id        BIGINT      REFERENCES orders(id) ON DELETE SET NULL,
  mode            TEXT        NOT NULL DEFAULT 'CASH'
                              CHECK (mode IN ('CASH','UPI','CARD','CREDIT','WALLET','OTHER')),
  amount          NUMERIC(12,2) NOT NULL,
  reference       TEXT,
  staff_id        BIGINT      REFERENCES staff(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 14. DISCOUNTS
-- ============================================================
CREATE TABLE discounts (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  order_id        BIGINT      REFERENCES orders(id) ON DELETE CASCADE,
  bill_id         BIGINT      REFERENCES bills(id) ON DELETE CASCADE,
  type            TEXT        NOT NULL CHECK (type IN ('PERCENT','FLAT','LOYALTY')),
  value           NUMERIC(10,2) NOT NULL,
  amount          NUMERIC(10,2) NOT NULL,
  reason          TEXT,
  requested_by    BIGINT      REFERENCES staff(id) ON DELETE SET NULL,
  approved_by     BIGINT      REFERENCES staff(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 15. VOID LOGS
-- ============================================================
CREATE TABLE void_logs (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  order_id        BIGINT      REFERENCES orders(id) ON DELETE SET NULL,
  item_name       TEXT        NOT NULL,
  quantity        INT         NOT NULL DEFAULT 1,
  unit_price      NUMERIC(10,2) NOT NULL DEFAULT 0,
  reason          TEXT,
  voided_by       BIGINT      REFERENCES staff(id) ON DELETE SET NULL,
  approved_by     BIGINT      REFERENCES staff(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 16. INVENTORY ITEMS
-- ============================================================
CREATE TABLE inventory_items (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  name            TEXT        NOT NULL,
  unit            TEXT        NOT NULL DEFAULT 'kg',
  sub_store       TEXT        NOT NULL DEFAULT 'MAIN'
                              CHECK (sub_store IN ('MAIN','KITCHEN','BAR')),
  current_stock   NUMERIC(12,3) NOT NULL DEFAULT 0,
  reorder_level   NUMERIC(12,3) DEFAULT 0,
  cost_per_unit   NUMERIC(10,2) DEFAULT 0,
  category        TEXT,
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 17. RECIPE ITEMS (BOM)
-- ============================================================
CREATE TABLE recipe_items (
  id              BIGSERIAL PRIMARY KEY,
  menu_item_id    BIGINT      NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  inventory_item_id BIGINT    NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  qty_per_serve   NUMERIC(12,4) NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 18. STOCK TRANSACTIONS
-- ============================================================
CREATE TABLE stock_transactions (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  inventory_item_id BIGINT    NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  type            TEXT        NOT NULL CHECK (type IN ('IN','OUT','ADJUSTMENT','TRANSFER','WASTE')),
  quantity        NUMERIC(12,3) NOT NULL,
  balance_after   NUMERIC(12,3) NOT NULL,
  reference       TEXT,
  notes           TEXT,
  staff_id        BIGINT      REFERENCES staff(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 19. PURCHASE ORDERS
-- ============================================================
CREATE TABLE purchase_orders (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  po_num          TEXT        NOT NULL,
  vendor_name     TEXT,
  vendor_phone    TEXT,
  status          TEXT        NOT NULL DEFAULT 'draft'
                              CHECK (status IN ('draft','sent','received','cancelled')),
  items           JSONB       NOT NULL DEFAULT '[]',
  total_amount    NUMERIC(12,2) NOT NULL DEFAULT 0,
  notes           TEXT,
  expected_at     TIMESTAMPTZ,
  received_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 20. ONLINE ORDERS
-- ============================================================
CREATE TABLE online_orders (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  channel         TEXT        NOT NULL CHECK (channel IN ('Swiggy','Zomato','Own','Other')),
  external_id     TEXT,
  customer_name   TEXT,
  customer_phone  TEXT,
  items           JSONB       NOT NULL DEFAULT '[]',
  subtotal        NUMERIC(12,2) NOT NULL DEFAULT 0,
  grand_total     NUMERIC(12,2) NOT NULL DEFAULT 0,
  status          TEXT        NOT NULL DEFAULT 'new'
                              CHECK (status IN ('new','accepted','preparing','dispatched','delivered','cancelled')),
  delivery_address TEXT,
  notes           TEXT,
  order_id        BIGINT      REFERENCES orders(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 21. RESERVATIONS
-- ============================================================
CREATE TABLE reservations (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  guest_id        BIGINT      REFERENCES guests(id) ON DELETE SET NULL,
  customer_name   TEXT        NOT NULL,
  customer_phone  TEXT,
  pax             INT         NOT NULL DEFAULT 2,
  table_id        BIGINT      REFERENCES restaurant_tables(id) ON DELETE SET NULL,
  reserved_at     TIMESTAMPTZ NOT NULL,
  status          TEXT        NOT NULL DEFAULT 'confirmed'
                              CHECK (status IN ('confirmed','seated','cancelled','no-show')),
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 22. EXPENSES
-- ============================================================
CREATE TABLE expenses (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  category        TEXT        NOT NULL,
  description     TEXT,
  amount          NUMERIC(12,2) NOT NULL,
  paid_to         TEXT,
  payment_mode    TEXT        DEFAULT 'CASH',
  receipt_url     TEXT,
  staff_id        BIGINT      REFERENCES staff(id) ON DELETE SET NULL,
  expense_date    DATE        NOT NULL DEFAULT CURRENT_DATE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 23. CASH REGISTER
-- ============================================================
CREATE TABLE cash_register (
  id              BIGSERIAL PRIMARY KEY,
  outlet_id       BIGINT      NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  staff_id        BIGINT      REFERENCES staff(id) ON DELETE SET NULL,
  type            TEXT        NOT NULL CHECK (type IN ('OPEN','CLOSE','IN','OUT')),
  amount          NUMERIC(12,2) NOT NULL,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES — for query performance
-- ============================================================
CREATE INDEX idx_staff_outlet         ON staff(outlet_id);
CREATE INDEX idx_staff_pin            ON staff(pin_hash);
CREATE INDEX idx_orders_outlet        ON orders(outlet_id);
CREATE INDEX idx_orders_status        ON orders(status);
CREATE INDEX idx_orders_created       ON orders(created_at);
CREATE INDEX idx_kots_outlet          ON kots(outlet_id);
CREATE INDEX idx_kots_destination     ON kots(destination);
CREATE INDEX idx_kots_status          ON kots(status);
CREATE INDEX idx_kot_items_kot        ON kot_items(kot_id);
CREATE INDEX idx_bills_outlet         ON bills(outlet_id);
CREATE INDEX idx_payments_outlet      ON payments(outlet_id);
CREATE INDEX idx_menu_items_outlet    ON menu_items(outlet_id);
CREATE INDEX idx_menu_items_category  ON menu_items(category_id);
CREATE INDEX idx_inventory_outlet     ON inventory_items(outlet_id);
CREATE INDEX idx_stock_trans_outlet   ON stock_transactions(outlet_id);
CREATE INDEX idx_guests_phone         ON guests(outlet_id, phone);
CREATE INDEX idx_tables_outlet        ON restaurant_tables(outlet_id);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
ALTER TABLE outlets            ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff              ENABLE ROW LEVEL SECURITY;
ALTER TABLE restaurant_tables  ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_categories    ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items         ENABLE ROW LEVEL SECURITY;
ALTER TABLE modifier_groups    ENABLE ROW LEVEL SECURITY;
ALTER TABLE modifiers          ENABLE ROW LEVEL SECURITY;
ALTER TABLE guests             ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders             ENABLE ROW LEVEL SECURITY;
ALTER TABLE kots               ENABLE ROW LEVEL SECURITY;
ALTER TABLE kot_items          ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills              ENABLE ROW LEVEL SECURITY;
ALTER TABLE sub_bills          ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments           ENABLE ROW LEVEL SECURITY;
ALTER TABLE discounts          ENABLE ROW LEVEL SECURITY;
ALTER TABLE void_logs          ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items    ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipe_items       ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders    ENABLE ROW LEVEL SECURITY;
ALTER TABLE online_orders      ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservations       ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses           ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_register      ENABLE ROW LEVEL SECURITY;

-- ── Outlets: owner sees only their outlets ─────────────────────────────────
CREATE POLICY "owner_outlets" ON outlets
  FOR ALL USING (owner_id = auth.uid());

-- ── Outlets: service role bypass (for staff PIN login via anon) ─────────────
CREATE POLICY "anon_read_outlets" ON outlets
  FOR SELECT USING (true);

-- ── Staff: anon can SELECT (needed for PIN login on lock screen) ─────────────
CREATE POLICY "anon_read_staff" ON staff
  FOR SELECT USING (true);

-- ── Staff: owner can INSERT/UPDATE/DELETE their outlet's staff ────────────────
CREATE POLICY "owner_manage_staff" ON staff
  FOR ALL USING (
    outlet_id IN (SELECT id FROM outlets WHERE owner_id = auth.uid())
  );

-- ── All other tables: owner of the outlet has full access ─────────────────────
-- (Uses a helper to avoid repetition)
DO $$
DECLARE
  tbl TEXT;
  tbls TEXT[] := ARRAY[
    'restaurant_tables','menu_categories','menu_items','modifier_groups','modifiers',
    'guests','orders','kots','kot_items','bills','sub_bills','payments','discounts',
    'void_logs','inventory_items','recipe_items','stock_transactions','purchase_orders',
    'online_orders','reservations','expenses','cash_register'
  ];
BEGIN
  FOREACH tbl IN ARRAY tbls LOOP
    EXECUTE format(
      'CREATE POLICY "outlet_owner_%s" ON %I FOR ALL USING (
         outlet_id IN (SELECT id FROM outlets WHERE owner_id = auth.uid())
       )',
      tbl, tbl
    );
  END LOOP;
END $$;

-- recipe_items has no outlet_id — join via menu_items
DROP POLICY IF EXISTS "outlet_owner_recipe_items" ON recipe_items;
CREATE POLICY "owner_recipe_items" ON recipe_items
  FOR ALL USING (
    menu_item_id IN (
      SELECT id FROM menu_items
      WHERE outlet_id IN (SELECT id FROM outlets WHERE owner_id = auth.uid())
    )
  );

-- kot_items has no outlet_id — join via kots
DROP POLICY IF EXISTS "outlet_owner_kot_items" ON kot_items;
CREATE POLICY "owner_kot_items" ON kot_items
  FOR ALL USING (
    kot_id IN (
      SELECT id FROM kots
      WHERE outlet_id IN (SELECT id FROM outlets WHERE owner_id = auth.uid())
    )
  );

-- sub_bills has no outlet_id — join via bills
DROP POLICY IF EXISTS "outlet_owner_sub_bills" ON sub_bills;
CREATE POLICY "owner_sub_bills" ON sub_bills
  FOR ALL USING (
    bill_id IN (
      SELECT id FROM bills
      WHERE outlet_id IN (SELECT id FROM outlets WHERE owner_id = auth.uid())
    )
  );

-- ============================================================
-- verify_pin RPC — called client-side to check PIN against hash
-- Returns TRUE if pin matches hash, FALSE otherwise
-- ============================================================
CREATE OR REPLACE FUNCTION verify_pin(input_pin TEXT, hashed_pin TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT hashed_pin = crypt(input_pin, hashed_pin);
$$;

-- Grant anon access (needed for staff lock screen, which is not authenticated)
GRANT EXECUTE ON FUNCTION verify_pin TO anon;
GRANT EXECUTE ON FUNCTION verify_pin TO authenticated;

-- ============================================================
-- SEED DATA — Demo outlet + staff with hashed PINs
-- ============================================================

-- Insert demo outlet (owner_id NULL for now — owner links on first login)
INSERT INTO outlets (id, name, address, city, type, status)
VALUES (1, 'Downtown Bistro', 'MG Road', 'Bangalore', 'Fine Dining', 'open')
ON CONFLICT (id) DO NOTHING;

-- Restart sequence so next outlet gets id=2
SELECT setval('outlets_id_seq', 1, true);

-- Insert staff with bcrypt-hashed PINs
-- PINs: Admin=0000, Manager=5678, Captain1=1234, Captain2=2345,
--        Steward=3456, Cashier=4567, Chef=6789, Bartender=7890
INSERT INTO staff (outlet_id, name, role, section, avatar, pin_hash, emp_id) VALUES
  (1, 'Admin / GM',    'Admin',     NULL,      'AD', crypt('0000', gen_salt('bf')), 'EMP0001'),
  (1, 'Suresh Yadav',  'Manager',   NULL,      'SY', crypt('5678', gen_salt('bf')), 'EMP0002'),
  (1, 'Rahul Sharma',  'Captain',   'Indoor',  'RS', crypt('1234', gen_salt('bf')), 'EMP0003'),
  (1, 'Priya Singh',   'Captain',   'Terrace', 'PS', crypt('2345', gen_salt('bf')), 'EMP0004'),
  (1, 'Amit Kumar',    'Steward',   'Indoor',  'AK', crypt('3456', gen_salt('bf')), 'EMP0005'),
  (1, 'Neha Patel',    'Cashier',   NULL,      'NP', crypt('4567', gen_salt('bf')), 'EMP0006'),
  (1, 'Ravi Mehta',    'Chef',      NULL,      'RM', crypt('6789', gen_salt('bf')), 'EMP0007'),
  (1, 'Pooja Nair',    'Bartender', NULL,      'PN', crypt('7890', gen_salt('bf')), 'EMP0008');

-- Insert demo tables
INSERT INTO restaurant_tables (outlet_id, number, section, capacity, status) VALUES
  (1, 'T1',  'Indoor',  4, 'available'),
  (1, 'T2',  'Indoor',  4, 'available'),
  (1, 'T3',  'Indoor',  6, 'available'),
  (1, 'T4',  'Indoor',  2, 'available'),
  (1, 'T5',  'Indoor',  4, 'available'),
  (1, 'T6',  'Indoor',  8, 'available'),
  (1, 'B1',  'Terrace', 4, 'available'),
  (1, 'B2',  'Terrace', 4, 'available'),
  (1, 'B3',  'Terrace', 6, 'available'),
  (1, 'B4',  'Terrace', 2, 'available'),
  (1, 'P1',  'Private', 8, 'available'),
  (1, 'P2',  'Private', 10,'available');

-- Insert demo menu categories
INSERT INTO menu_categories (outlet_id, name, destination, sort_order) VALUES
  (1, 'Starters',    'KITCHEN', 1),
  (1, 'Main Course', 'KITCHEN', 2),
  (1, 'Breads',      'KITCHEN', 3),
  (1, 'Desserts',    'KITCHEN', 4),
  (1, 'Soft Drinks', 'BAR',     5),
  (1, 'Mocktails',   'BAR',     6),
  (1, 'Cocktails',   'BAR',     7),
  (1, 'Beer & Wine', 'BAR',     8);

-- Insert demo menu items
INSERT INTO menu_items (outlet_id, category_id, name, price, tax_rate, is_veg, kot_route) VALUES
  -- Starters
  (1, 1, 'Paneer Tikka',         320, 5,  true,  'kitchen'),
  (1, 1, 'Veg Spring Roll',      180, 5,  true,  'kitchen'),
  (1, 1, 'Chicken 65',           380, 5,  false, 'kitchen'),
  (1, 1, 'Fish Fingers',         420, 5,  false, 'kitchen'),
  -- Main Course
  (1, 2, 'Dal Makhani',          280, 5,  true,  'kitchen'),
  (1, 2, 'Palak Paneer',         300, 5,  true,  'kitchen'),
  (1, 2, 'Butter Chicken',       420, 5,  false, 'kitchen'),
  (1, 2, 'Mutton Rogan Josh',    520, 5,  false, 'kitchen'),
  -- Breads
  (1, 3, 'Butter Naan',           60, 5,  true,  'kitchen'),
  (1, 3, 'Tandoori Roti',         40, 5,  true,  'kitchen'),
  (1, 3, 'Garlic Naan',           80, 5,  true,  'kitchen'),
  -- Desserts
  (1, 4, 'Gulab Jamun',          120, 5,  true,  'kitchen'),
  (1, 4, 'Ice Cream',            150, 5,  true,  'kitchen'),
  -- Soft Drinks
  (1, 5, 'Coca Cola',             80, 18, true,  'bar'),
  (1, 5, 'Fresh Lime Soda',       90, 18, true,  'bar'),
  (1, 5, 'Mineral Water',         40, 18, true,  'bar'),
  -- Mocktails
  (1, 6, 'Virgin Mojito',        180, 18, true,  'bar'),
  (1, 6, 'Blue Lagoon',          200, 18, true,  'bar'),
  -- Cocktails
  (1, 7, 'Mojito',               350, 18, true,  'bar'),
  (1, 7, 'Margarita',            380, 18, true,  'bar'),
  (1, 7, 'Whisky Sour',          420, 18, false, 'bar'),
  -- Beer & Wine
  (1, 8, 'Kingfisher Pint',      280, 18, false, 'bar'),
  (1, 8, 'House Red Wine',       480, 18, false, 'bar');
