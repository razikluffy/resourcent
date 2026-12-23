export type Language = 'en' | 'ta' | 'tanglish';
export type UserRole = 'owner' | 'staff';

export type MachineStatus =
  | 'available'
  | 'rented'
  | 'under_maintenance'
  | 'damaged'
  | 'lost'
  | 'retired';

export type RentalType = 'hourly' | 'half_day' | 'daily' | 'weekly' | 'custom';
export type RentalStatus = 'active' | 'partial_return' | 'completed' | 'overdue' | 'cancelled';
export type ReturnCondition =
  | 'good'
  | 'minor_damage'
  | 'major_damage'
  | 'accessories_missing'
  | 'requires_maintenance';

export type PaymentMethod = 'cash' | 'upi' | 'bank_transfer' | 'credit';
export type PaymentType =
  | 'advance'
  | 'rental_settlement'
  | 'partial'
  | 'late_fee'
  | 'damage_fee'
  | 'credit_settlement';

export interface Shop {
  id: string;
  name: string;
  name_ta: string | null;
  owner_name: string;
  phone: string;
  alternate_phone: string | null;
  address: string;
  city: string;
  state: string;
  gst_number: string | null;
  logo_url: string | null;
  currency: string;
  timezone: string;
  terms_and_conditions: string | null;
}

export interface UserProfile {
  id: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  shop_id: string;
  preferred_language: Language;
  simplified_mode: boolean;
}

export interface Category {
  id: string;
  shop_id: string;
  name_en: string;
  name_ta: string;
  code_prefix: string;
  is_custom: boolean;
}

export interface Machine {
  id: string;
  shop_id: string;
  category_id: string;
  category_name?: string;
  asset_code: string;
  name_en: string;
  name_ta: string;
  brand: string;
  model_number: string | null;
  serial_number: string | null;
  purchase_date: string | null;
  purchase_price_paise: number;
  hourly_rate_paise: number;
  half_day_rate_paise: number;
  daily_rate_paise: number;
  weekly_rate_paise: number;
  security_deposit_paise: number;
  image_url: string | null;
  accessories: string[];
  physical_condition: string;
  storage_location: string | null;
  status: MachineStatus;
  notes: string | null;
  qr_code_payload: string;
  created_at: string;
  updated_at: string;
}

export interface SparePart {
  id: string;
  shop_id: string;
  sku: string;
  name_en: string;
  name_ta: string | null;
  category: string;
  quantity: number;
  min_stock_threshold: number;
  unit: string;
  unit_price_paise: number;
}

export interface Customer {
  id: string;
  shop_id: string;
  customer_code: string;
  full_name: string;
  phone: string;
  alternate_phone: string | null;
  address: string | null;
  village_or_city: string | null;
  photo_url: string | null;
  company_name: string | null;
  notes: string | null;
  outstanding_balance_paise: number;
  total_paid_paise: number;
  late_returns_count: number;
  created_at: string;
}

export interface RentalItem {
  id: string;
  rental_id: string;
  machine_id: string;
  machine_name?: string;
  machine_asset_code?: string;
  rate_paise: number;
  deposit_paise: number;
  accessories_issued: string[];
  issue_condition: string;
  status: 'rented' | 'returned';
  returned_at: string | null;
}

export interface Rental {
  id: string;
  shop_id: string;
  customer_id: string;
  customer_name?: string;
  customer_phone?: string;
  rental_number: string;
  rental_type: RentalType;
  start_at: string;
  expected_return_at: string;
  actual_return_at: string | null;
  status: RentalStatus;
  subtotal_paise: number;
  overtime_paise: number;
  late_fee_paise: number;
  damage_charges_paise: number;
  transport_charges_paise: number;
  discount_paise: number;
  total_amount_paise: number;
  advance_paid_paise: number;
  amount_paid_paise: number;
  outstanding_paise: number;
  deposit_held_paise: number;
  deposit_refunded_paise: number;
  deposit_deducted_paise: number;
  notes: string | null;
  items: RentalItem[];
  last_reminder_at?: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  shop_id: string;
  rental_id: string | null;
  customer_id: string;
  customer_name?: string;
  rental_number?: string;
  amount_paise: number;
  payment_type: PaymentType;
  payment_method: PaymentMethod;
  reference_number: string | null;
  notes: string | null;
  paid_at: string;
}

export interface MaintenanceRecord {
  id: string;
  shop_id: string;
  machine_id: string;
  machine_name?: string;
  machine_asset_code?: string;
  service_date: string;
  repair_description: string;
  technician_name: string | null;
  spare_parts_used: string | null;
  repair_cost_paise: number;
  next_service_date: string | null;
  downtime_days: number;
  status: 'pending' | 'in_progress' | 'completed';
}

export interface RentalPricingRules {
  shop_id: string;
  billing_mode: '24_hour' | 'calendar_day';
  half_day_hours: number;
  full_day_hours: number;
  grace_period_minutes: number;
  overtime_rate_percent: number;
  late_fee_per_day_paise: number;
  minimum_rental_paise: number;
  weekly_discount_percent: number;
  rounding_mode: 'none' | 'nearest_10' | 'ceil_10';
  allow_combined_overtime_and_late_fee: boolean;
}

export interface AppNotification {
  id: string;
  type: 'due_today' | 'overdue' | 'pending_payment' | 'low_stock' | 'maintenance_due' | 'daily_summary';
  title: string;
  message: string;
  reference_id?: string;
  is_read: boolean;
  created_at: string;
}

export interface ApplicationSettings {
  shop_id: string;
  ai_enabled: boolean;
  ai_provider: 'gemini' | 'groq' | 'rule_based';
  ai_model: string;
  voice_enabled: boolean;
  default_language: Language;
  simplified_mode_default: boolean;
}

export interface AuditLog {
  id: string;
  shop_id: string;
  user_id: string;
  user_name?: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  details: string;
  created_at: string;
}
