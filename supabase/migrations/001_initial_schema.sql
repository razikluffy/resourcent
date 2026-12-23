-- ToolMate AI: 001_initial_schema.sql
-- Normalized 25-table PostgreSQL schema for Power Tools Rental & Inventory Management
-- Currency: INR stored in integer paise (100 paise = ₹1)
-- Timezone: Asia/Kolkata

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper trigger function for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. shops
CREATE TABLE shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  name_ta TEXT,
  owner_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  alternate_phone TEXT,
  address TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Chennai',
  state TEXT NOT NULL DEFAULT 'Tamil Nadu',
  gst_number TEXT,
  logo_url TEXT,
  currency TEXT NOT NULL DEFAULT 'INR',
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  terms_and_conditions TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- 2. profiles (extends auth.users)
CREATE TABLE profiles (
  id UUID PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'ta', 'tanglish')),
  simplified_mode BOOLEAN NOT NULL DEFAULT FALSE,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. roles
CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (name IN ('owner', 'staff')),
  description TEXT,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. shop_members
CREATE TABLE shop_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (shop_id, user_id)
);

-- 5. categories
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  code_prefix TEXT NOT NULL,
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (shop_id, name_en)
);

-- 6. machine_models
CREATE TABLE machine_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES categories(id),
  brand TEXT NOT NULL,
  model_number TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  default_hourly_paise INTEGER NOT NULL DEFAULT 0,
  default_half_day_paise INTEGER NOT NULL DEFAULT 0,
  default_daily_paise INTEGER NOT NULL DEFAULT 0,
  default_weekly_paise INTEGER NOT NULL DEFAULT 0,
  default_deposit_paise INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- 7. machines (independent physical asset per row)
CREATE TABLE machines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  model_id UUID REFERENCES machine_models(id),
  category_id UUID NOT NULL REFERENCES categories(id),
  asset_code TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL,
  brand TEXT NOT NULL,
  model_number TEXT,
  serial_number TEXT,
  purchase_date DATE,
  purchase_price_paise BIGINT NOT NULL DEFAULT 0,
  hourly_rate_paise INTEGER NOT NULL DEFAULT 0,
  half_day_rate_paise INTEGER NOT NULL DEFAULT 0,
  daily_rate_paise INTEGER NOT NULL DEFAULT 0,
  weekly_rate_paise INTEGER NOT NULL DEFAULT 0,
  security_deposit_paise INTEGER NOT NULL DEFAULT 0,
  image_url TEXT,
  physical_condition TEXT NOT NULL DEFAULT 'good',
  storage_location TEXT,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'rented', 'under_maintenance', 'damaged', 'lost', 'retired')),
  notes TEXT,
  qr_code_payload TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (shop_id, asset_code)
);

-- 8. machine_accessories
CREATE TABLE machine_accessories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id UUID NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  condition TEXT NOT NULL DEFAULT 'good',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. customers
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  customer_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  alternate_phone TEXT,
  address TEXT,
  village_or_city TEXT,
  photo_url TEXT,
  company_name TEXT,
  notes TEXT,
  outstanding_balance_paise BIGINT NOT NULL DEFAULT 0,
  total_paid_paise BIGINT NOT NULL DEFAULT 0,
  late_returns_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (shop_id, phone),
  UNIQUE (shop_id, customer_code)
);

-- 10. rentals
CREATE TABLE rentals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES customers(id),
  rental_number TEXT NOT NULL,
  rental_type TEXT NOT NULL CHECK (rental_type IN ('hourly', 'half_day', 'daily', 'weekly', 'custom')),
  start_at TIMESTAMPTZ NOT NULL,
  expected_return_at TIMESTAMPTZ NOT NULL,
  actual_return_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'partial_return', 'completed', 'overdue', 'cancelled')),
  subtotal_paise BIGINT NOT NULL DEFAULT 0,
  overtime_paise BIGINT NOT NULL DEFAULT 0,
  late_fee_paise BIGINT NOT NULL DEFAULT 0,
  damage_charges_paise BIGINT NOT NULL DEFAULT 0,
  transport_charges_paise BIGINT NOT NULL DEFAULT 0,
  discount_paise BIGINT NOT NULL DEFAULT 0,
  total_amount_paise BIGINT NOT NULL DEFAULT 0,
  advance_paid_paise BIGINT NOT NULL DEFAULT 0,
  amount_paid_paise BIGINT NOT NULL DEFAULT 0,
  outstanding_paise BIGINT NOT NULL DEFAULT 0,
  deposit_held_paise BIGINT NOT NULL DEFAULT 0,
  pricing_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (shop_id, rental_number)
);

-- 11. rental_items
CREATE TABLE rental_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rental_id UUID NOT NULL REFERENCES rentals(id) ON DELETE CASCADE,
  machine_id UUID NOT NULL REFERENCES machines(id),
  rate_paise INTEGER NOT NULL,
  deposit_paise INTEGER NOT NULL DEFAULT 0,
  accessories_issued JSONB NOT NULL DEFAULT '[]'::jsonb,
  issue_condition TEXT NOT NULL DEFAULT 'good',
  status TEXT NOT NULL DEFAULT 'rented' CHECK (status IN ('rented', 'returned')),
  returned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- Prevent double-booking of the same machine while active
CREATE UNIQUE INDEX idx_unique_active_rental_machine
  ON rental_items (machine_id)
  WHERE returned_at IS NULL AND deleted_at IS NULL;

-- 12. rental_returns
CREATE TABLE rental_returns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  rental_id UUID NOT NULL REFERENCES rentals(id) ON DELETE CASCADE,
  rental_item_id UUID REFERENCES rental_items(id),
  machine_id UUID NOT NULL REFERENCES machines(id),
  returned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  return_condition TEXT NOT NULL CHECK (return_condition IN ('good', 'minor_damage', 'major_damage', 'accessories_missing', 'requires_maintenance')),
  damage_charges_paise INTEGER NOT NULL DEFAULT 0,
  damage_notes TEXT,
  damage_photo_url TEXT,
  deposit_deducted_paise INTEGER NOT NULL DEFAULT 0,
  deposit_refunded_paise INTEGER NOT NULL DEFAULT 0,
  processed_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. payments
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  rental_id UUID REFERENCES rentals(id),
  customer_id UUID NOT NULL REFERENCES customers(id),
  amount_paise BIGINT NOT NULL,
  payment_type TEXT NOT NULL CHECK (payment_type IN ('advance', 'rental_settlement', 'partial', 'late_fee', 'damage_fee', 'credit_settlement')),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'upi', 'bank_transfer', 'credit')),
  reference_number TEXT,
  notes TEXT,
  received_by UUID REFERENCES profiles(id),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. security_deposits
CREATE TABLE security_deposits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  rental_id UUID NOT NULL REFERENCES rentals(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES customers(id),
  amount_paise BIGINT NOT NULL,
  refunded_paise BIGINT NOT NULL DEFAULT 0,
  deducted_paise BIGINT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'held' CHECK (status IN ('held', 'partially_refunded', 'refunded', 'forfeited')),
  payment_method TEXT NOT NULL DEFAULT 'cash',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. maintenance_records
CREATE TABLE maintenance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  machine_id UUID NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
  service_date DATE NOT NULL,
  repair_description TEXT NOT NULL,
  technician_name TEXT,
  spare_parts_used TEXT,
  repair_cost_paise BIGINT NOT NULL DEFAULT 0,
  next_service_date DATE,
  downtime_days INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. spare_parts (consumables & spare parts quantity stock)
CREATE TABLE spare_parts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_ta TEXT,
  category TEXT NOT NULL DEFAULT 'spare_part',
  quantity INTEGER NOT NULL DEFAULT 0,
  min_stock_threshold INTEGER NOT NULL DEFAULT 5,
  unit TEXT NOT NULL DEFAULT 'pcs',
  unit_price_paise INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (shop_id, sku)
);

-- 17. stock_movements
CREATE TABLE stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  spare_part_id UUID NOT NULL REFERENCES spare_parts(id) ON DELETE CASCADE,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('in', 'out', 'adjustment')),
  quantity INTEGER NOT NULL,
  reason TEXT,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. expenses
CREATE TABLE expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  machine_id UUID REFERENCES machines(id),
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_paise BIGINT NOT NULL,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. notifications
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('due_today', 'overdue', 'pending_payment', 'low_stock', 'maintenance_due', 'daily_summary')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  reference_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. reminder_history
CREATE TABLE reminder_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  rental_id UUID NOT NULL REFERENCES rentals(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES customers(id),
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'call', 'sms', 'in_person')),
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ta')),
  message_text TEXT,
  sent_by UUID REFERENCES profiles(id),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. rental_pricing_rules
CREATE TABLE rental_pricing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE UNIQUE,
  billing_mode TEXT NOT NULL DEFAULT '24_hour' CHECK (billing_mode IN ('24_hour', 'calendar_day')),
  half_day_hours INTEGER NOT NULL DEFAULT 4,
  full_day_hours INTEGER NOT NULL DEFAULT 24,
  grace_period_minutes INTEGER NOT NULL DEFAULT 30,
  overtime_rate_percent INTEGER NOT NULL DEFAULT 15,
  late_fee_per_day_paise INTEGER NOT NULL DEFAULT 10000,
  minimum_rental_paise INTEGER NOT NULL DEFAULT 10000,
  weekly_discount_percent INTEGER NOT NULL DEFAULT 10,
  rounding_mode TEXT NOT NULL DEFAULT 'nearest_10' CHECK (rounding_mode IN ('none', 'nearest_10', 'ceil_10')),
  allow_combined_overtime_and_late_fee BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. ai_conversations
CREATE TABLE ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id),
  language TEXT NOT NULL DEFAULT 'en',
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 23. ai_action_logs
CREATE TABLE ai_action_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES ai_conversations(id),
  user_id UUID REFERENCES profiles(id),
  tool_name TEXT NOT NULL,
  input_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  confirmation_status TEXT NOT NULL DEFAULT 'pending' CHECK (confirmation_status IN ('pending', 'confirmed', 'cancelled', 'executed', 'failed')),
  result_payload JSONB,
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 24. audit_logs
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  old_values JSONB,
  new_values JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 25. application_settings
CREATE TABLE application_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE UNIQUE,
  ai_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ai_provider TEXT NOT NULL DEFAULT 'gemini' CHECK (ai_provider IN ('gemini', 'groq', 'rule_based')),
  ai_model TEXT NOT NULL DEFAULT 'gemini-2.0-flash',
  voice_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  default_language TEXT NOT NULL DEFAULT 'en' CHECK (default_language IN ('en', 'ta', 'tanglish')),
  simplified_mode_default BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast queries
CREATE INDEX idx_machines_shop_status ON machines(shop_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_machines_asset_code ON machines(shop_id, asset_code);
CREATE INDEX idx_customers_shop_phone ON customers(shop_id, phone) WHERE deleted_at IS NULL;
CREATE INDEX idx_rentals_shop_status ON rentals(shop_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_rentals_expected_return ON rentals(shop_id, expected_return_at) WHERE status IN ('active', 'overdue', 'partial_return');
CREATE INDEX idx_payments_shop_paid_at ON payments(shop_id, paid_at);
CREATE INDEX idx_maintenance_shop_machine ON maintenance_records(shop_id, machine_id);
CREATE INDEX idx_notifications_shop_unread ON notifications(shop_id, is_read);
CREATE INDEX idx_audit_logs_shop_created ON audit_logs(shop_id, created_at DESC);

-- Updated_at triggers
CREATE TRIGGER trg_shops_updated BEFORE UPDATE ON shops FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trg_machines_updated BEFORE UPDATE ON machines FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trg_customers_updated BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trg_rentals_updated BEFORE UPDATE ON rentals FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trg_maintenance_updated BEFORE UPDATE ON maintenance_records FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
