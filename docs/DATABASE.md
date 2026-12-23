# Database Schema — ToolMate AI

25 normalized PostgreSQL tables defined in `supabase/migrations/001_initial_schema.sql`:
- **Tenancy & Auth**: `shops`, `profiles`, `roles`, `shop_members`, `application_settings`, `audit_logs`
- **Inventory**: `categories`, `machine_models`, `machines`, `machine_accessories`, `spare_parts`, `stock_movements`
- **Customers & Rentals**: `customers`, `rentals`, `rental_items`, `rental_returns`, `rental_pricing_rules`
- **Finance**: `payments`, `security_deposits`, `expenses`
- **Maintenance & Alerts**: `maintenance_records`, `notifications`, `reminder_history`
- **AI**: `ai_conversations`, `ai_action_logs`

## Integrity Guarantees
- **Integer Paise**: All monetary columns end in `_paise` (`BIGINT` / `INTEGER`).
- **Double-Booking Prevention**: Partial unique index `idx_unique_active_rental_machine` on `rental_items(machine_id) WHERE returned_at IS NULL AND deleted_at IS NULL` + `FOR UPDATE` row locking in `create_rental_transaction` RPC (`003_rpc_functions.sql`).
- **Shop-Level Isolation**: Row Level Security (`002_rls_policies.sql`) using `is_shop_member()` and `is_shop_owner()`.
