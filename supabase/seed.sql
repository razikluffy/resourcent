-- ToolMate AI: seed.sql
-- Demo seed data for Sri Murugan Power Tools, Coimbatore, Tamil Nadu
-- Currency: INR in integer paise (e.g., 50000 = ₹500.00)

INSERT INTO roles (id, name, description, permissions) VALUES
  ('11111111-1111-1111-1111-111111111101', 'owner', 'Shop Owner with full access', '{"all": true}'::jsonb),
  ('11111111-1111-1111-1111-111111111102', 'staff', 'Shop Staff with operational access', '{"rentals": true, "returns": true, "customers": true, "machines": true, "ai": true}'::jsonb)
ON CONFLICT (name) DO NOTHING;

INSERT INTO shops (id, name, name_ta, owner_name, phone, address, city, state, terms_and_conditions) VALUES
  (
    '22222222-2222-2222-2222-222222222201',
    'Sri Murugan Power Tools & Rentals',
    'ஸ்ரீ முருகன் பவர் டூல்ஸ் வாடகை நிலையம்',
    'Senthil Nathan',
    '+91 98422 11223',
    '45, Cross Cut Road, Gandhipuram',
    'Coimbatore',
    'Tamil Nadu',
    '1. Machines must be returned in clean working condition. 2. Late returns incur daily charges. 3. Damage or lost accessories will be deducted from security deposit.'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO rental_pricing_rules (shop_id, billing_mode, half_day_hours, full_day_hours, grace_period_minutes, overtime_rate_percent, late_fee_per_day_paise, minimum_rental_paise, weekly_discount_percent, rounding_mode, allow_combined_overtime_and_late_fee)
VALUES ('22222222-2222-2222-2222-222222222201', '24_hour', 4, 24, 30, 15, 10000, 10000, 10, 'nearest_10', FALSE)
ON CONFLICT (shop_id) DO NOTHING;

INSERT INTO application_settings (shop_id, ai_enabled, ai_provider, ai_model, voice_enabled, default_language)
VALUES ('22222222-2222-2222-2222-222222222201', TRUE, 'gemini', 'gemini-2.0-flash', TRUE, 'en')
ON CONFLICT (shop_id) DO NOTHING;

-- Categories
INSERT INTO categories (id, shop_id, name_en, name_ta, code_prefix) VALUES
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222201', 'Drilling Machine', 'துளையிடும் இயந்திரம்', 'DRL'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222201', 'Hammer Drill', 'ஹேமர் டிரில்', 'BHD'),
  ('33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222201', 'Demolition Hammer', 'டெமாலிஷன் ஹேமர்', 'BDH'),
  ('33333333-3333-3333-3333-333333333304', '22222222-2222-2222-2222-222222222201', 'Angle Grinder', 'ஆங்கிள் கிரைண்டர்', 'AGR'),
  ('33333333-3333-3333-3333-333333333305', '22222222-2222-2222-2222-222222222201', 'Concrete Cutter', 'கான்கிரீட் கட்டர்', 'CCT'),
  ('33333333-3333-3333-3333-333333333306', '22222222-2222-2222-2222-222222222201', 'Marble Cutter', 'மார்பிள் கட்டர்', 'MCT'),
  ('33333333-3333-3333-3333-333333333307', '22222222-2222-2222-2222-222222222201', 'Welding Machine', 'வெல்டிங் இயந்திரம்', 'WLD'),
  ('33333333-3333-3333-3333-333333333308', '22222222-2222-2222-2222-222222222201', 'Generator', 'ஜெனரேட்டர்', 'GEN')
ON CONFLICT DO NOTHING;
