import { z } from 'zod';

export const machineCreateSchema = z.object({
  category_id: z.string().min(1),
  name_en: z.string().min(2).max(120),
  name_ta: z.string().optional().default(''),
  brand: z.string().min(1).max(80),
  model_number: z.string().optional().nullable(),
  serial_number: z.string().optional().nullable(),
  purchase_date: z.string().optional().nullable(),
  purchase_price_rupees: z.number().min(0).default(0),
  hourly_rate_rupees: z.number().min(0).default(0),
  half_day_rate_rupees: z.number().min(0).default(0),
  daily_rate_rupees: z.number().min(0),
  weekly_rate_rupees: z.number().min(0).default(0),
  security_deposit_rupees: z.number().min(0).default(0),
  storage_location: z.string().optional().nullable(),
  accessories: z.array(z.string()).default([]),
  physical_condition: z.string().default('Good'),
  notes: z.string().optional().nullable(),
  quantity: z.number().int().min(1).max(100).default(1),
});

export const customerCreateSchema = z.object({
  full_name: z.string().min(2).max(120),
  phone: z.string().regex(/^[0-9+\-\s]{8,15}$/, 'Valid mobile number is required'),
  alternate_phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  village_or_city: z.string().optional().nullable(),
  company_name: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const rentalCreateSchema = z.object({
  customer_id: z.string().min(1),
  machine_ids: z.array(z.string().min(1)).min(1),
  rental_type: z.enum(['hourly', 'half_day', 'daily', 'weekly', 'custom']),
  start_at: z.string().min(1),
  expected_return_at: z.string().min(1),
  custom_rates_paise: z.record(z.string(), z.number().int().min(0)).optional(),
  advance_paid_paise: z.number().int().min(0).default(0),
  deposit_held_paise: z.number().int().min(0).default(0),
  discount_paise: z.number().int().min(0).default(0),
  transport_charges_paise: z.number().int().min(0).default(0),
  payment_method: z.enum(['cash', 'upi', 'bank_transfer', 'credit']).default('cash'),
  accessories_issued: z.array(z.string()).default([]),
  issue_condition: z.string().default('good'),
  notes: z.string().optional().nullable(),
});

export const returnProcessSchema = z.object({
  rental_id: z.string().min(1),
  machine_ids: z.array(z.string().min(1)).min(1),
  return_condition: z.enum([
    'good',
    'minor_damage',
    'major_damage',
    'accessories_missing',
    'requires_maintenance',
  ]),
  damage_charges_paise: z.number().int().min(0).default(0),
  damage_notes: z.string().optional().nullable(),
  payment_collected_paise: z.number().int().min(0).default(0),
  payment_method: z.enum(['cash', 'upi', 'bank_transfer', 'credit']).default('cash'),
  deposit_deducted_paise: z.number().int().min(0).default(0),
  deposit_refunded_paise: z.number().int().min(0).default(0),
  actual_return_at: z.string().optional(),
});

export const paymentCreateSchema = z.object({
  customer_id: z.string().min(1),
  rental_id: z.string().optional().nullable(),
  amount_paise: z.number().int().positive(),
  payment_type: z.enum([
    'advance',
    'rental_settlement',
    'partial',
    'late_fee',
    'damage_fee',
    'credit_settlement',
  ]),
  payment_method: z.enum(['cash', 'upi', 'bank_transfer', 'credit']),
  reference_number: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});
