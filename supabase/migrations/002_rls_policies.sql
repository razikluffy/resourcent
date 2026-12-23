-- ToolMate AI: 002_rls_policies.sql
-- Row Level Security with Shop-Level Data Isolation & Role Permissions

ALTER TABLE shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE shop_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE machine_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE machines ENABLE ROW LEVEL SECURITY;
ALTER TABLE machine_accessories ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE rentals ENABLE ROW LEVEL SECURITY;
ALTER TABLE rental_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE rental_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_deposits ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE spare_parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminder_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE rental_pricing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_action_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE application_settings ENABLE ROW LEVEL SECURITY;

-- Helper: Check if current authenticated user belongs to shop_id
CREATE OR REPLACE FUNCTION is_shop_member(target_shop_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM shop_members sm
    WHERE sm.shop_id = target_shop_id
      AND sm.user_id = auth.uid()
      AND sm.is_active = TRUE
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Helper: Check if current authenticated user is an owner of shop_id
CREATE OR REPLACE FUNCTION is_shop_owner(target_shop_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM shop_members sm
    JOIN roles r ON r.id = sm.role_id
    WHERE sm.shop_id = target_shop_id
      AND sm.user_id = auth.uid()
      AND sm.is_active = TRUE
      AND r.name = 'owner'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Profiles: users can view and update their own profile
CREATE POLICY "profiles_self_select" ON profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "profiles_self_update" ON profiles FOR UPDATE USING (id = auth.uid());

-- Shops: members can read, only owners can update
CREATE POLICY "shops_member_select" ON shops FOR SELECT USING (is_shop_member(id));
CREATE POLICY "shops_owner_update" ON shops FOR UPDATE USING (is_shop_owner(id));

-- Shop members: members can view, owners can manage
CREATE POLICY "shop_members_select" ON shop_members FOR SELECT USING (is_shop_member(shop_id));
CREATE POLICY "shop_members_owner_all" ON shop_members FOR ALL USING (is_shop_owner(shop_id));

-- Standard shop-scoped tables (members read/insert/update; owners only for permanent delete)
CREATE POLICY "categories_member_all" ON categories FOR ALL USING (is_shop_member(shop_id));
CREATE POLICY "machine_models_member_all" ON machine_models FOR ALL USING (is_shop_member(shop_id));
CREATE POLICY "machines_member_select" ON machines FOR SELECT USING (is_shop_member(shop_id));
CREATE POLICY "machines_member_insert" ON machines FOR INSERT WITH CHECK (is_shop_member(shop_id));
CREATE POLICY "machines_member_update" ON machines FOR UPDATE USING (is_shop_member(shop_id));
CREATE POLICY "machines_owner_delete" ON machines FOR DELETE USING (is_shop_owner(shop_id));

CREATE POLICY "customers_member_select" ON customers FOR SELECT USING (is_shop_member(shop_id));
CREATE POLICY "customers_member_insert" ON customers FOR INSERT WITH CHECK (is_shop_member(shop_id));
CREATE POLICY "customers_member_update" ON customers FOR UPDATE USING (is_shop_member(shop_id));
CREATE POLICY "customers_owner_delete" ON customers FOR DELETE USING (is_shop_owner(shop_id));

CREATE POLICY "rentals_member_all" ON rentals FOR ALL USING (is_shop_member(shop_id));
CREATE POLICY "rental_items_member_all" ON rental_items FOR ALL USING (
  EXISTS (SELECT 1 FROM rentals r WHERE r.id = rental_items.rental_id AND is_shop_member(r.shop_id))
);
CREATE POLICY "rental_returns_member_all" ON rental_returns FOR ALL USING (is_shop_member(shop_id));
CREATE POLICY "payments_member_all" ON payments FOR ALL USING (is_shop_member(shop_id));
CREATE POLICY "security_deposits_member_all" ON security_deposits FOR ALL USING (is_shop_member(shop_id));
CREATE POLICY "maintenance_member_all" ON maintenance_records FOR ALL USING (is_shop_member(shop_id));
CREATE POLICY "spare_parts_member_all" ON spare_parts FOR ALL USING (is_shop_member(shop_id));
CREATE POLICY "stock_movements_member_all" ON stock_movements FOR ALL USING (is_shop_member(shop_id));
CREATE POLICY "notifications_member_all" ON notifications FOR ALL USING (is_shop_member(shop_id));
CREATE POLICY "reminder_history_member_all" ON reminder_history FOR ALL USING (is_shop_member(shop_id));
CREATE POLICY "ai_conversations_member_all" ON ai_conversations FOR ALL USING (is_shop_member(shop_id));
CREATE POLICY "ai_action_logs_member_all" ON ai_action_logs FOR ALL USING (is_shop_member(shop_id));

-- Owner-restricted sensitive tables (financial expenses, pricing rules, audit logs, app settings)
CREATE POLICY "expenses_owner_all" ON expenses FOR ALL USING (is_shop_owner(shop_id));
CREATE POLICY "pricing_rules_member_select" ON rental_pricing_rules FOR SELECT USING (is_shop_member(shop_id));
CREATE POLICY "pricing_rules_owner_update" ON rental_pricing_rules FOR UPDATE USING (is_shop_owner(shop_id));
CREATE POLICY "audit_logs_owner_select" ON audit_logs FOR SELECT USING (is_shop_owner(shop_id));
CREATE POLICY "app_settings_member_select" ON application_settings FOR SELECT USING (is_shop_member(shop_id));
CREATE POLICY "app_settings_owner_update" ON application_settings FOR UPDATE USING (is_shop_owner(shop_id));
