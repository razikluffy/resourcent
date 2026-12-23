import { describe, it, expect } from 'vitest';
import { calculateRental } from '@/lib/engine/rental-calculator';
import type { RentalPricingRules } from '@/types/database';

const DEMO_PRICING_RULES: RentalPricingRules = {
  shop_id: '22222222-2222-2222-2222-222222222201',
  billing_mode: '24_hour',
  half_day_hours: 4,
  full_day_hours: 24,
  grace_period_minutes: 30,
  overtime_rate_percent: 15,
  late_fee_per_day_paise: 10000,
  minimum_rental_paise: 10000,
  weekly_discount_percent: 10,
  rounding_mode: 'nearest_10',
  allow_combined_overtime_and_late_fee: false,
};

describe('Deterministic Rental Calculation Engine', () => {
  it('calculates daily rental with advance and separate security deposit', () => {
    // Example from spec: Daily ₹500, 3 days = ₹1,500, Advance ₹500, Deposit ₹1,000, Outstanding ₹1,000
    const res = calculateRental({
      rentalType: 'daily',
      startAt: '2026-12-01T09:00:00Z',
      expectedReturnAt: '2026-12-04T09:00:00Z',
      ratePaise: 50000,
      dailyRatePaise: 50000,
      advancePaidPaise: 50000,
      depositHeldPaise: 100000,
      rules: { ...DEMO_PRICING_RULES, rounding_mode: 'none' },
    });

    expect(res.billableUnits).toBe(3);
    expect(res.baseRentalPaise).toBe(150000);
    expect(res.totalRentalPaise).toBe(150000);
    expect(res.outstandingRentalPaise).toBe(100000);
    expect(res.depositHeldPaise).toBe(100000);
    expect(res.depositRefundPaise).toBe(100000);
  });

  it('calculates hourly billing accurately', () => {
    const res = calculateRental({
      rentalType: 'hourly',
      startAt: '2026-12-01T09:00:00Z',
      expectedReturnAt: '2026-12-01T14:00:00Z',
      ratePaise: 10000, // ₹100/hr
      dailyRatePaise: 50000,
      rules: { ...DEMO_PRICING_RULES, rounding_mode: 'none' },
    });

    expect(res.billableUnits).toBe(5);
    expect(res.totalRentalPaise).toBe(50000);
  });

  it('respects grace period without charging overtime', () => {
    const res = calculateRental({
      rentalType: 'daily',
      startAt: '2026-12-01T09:00:00Z',
      expectedReturnAt: '2026-12-02T09:00:00Z',
      actualReturnAt: '2026-12-02T09:25:00Z', // 25 min late, grace is 30 min
      ratePaise: 50000,
      dailyRatePaise: 50000,
      rules: { ...DEMO_PRICING_RULES, rounding_mode: 'none' },
    });

    expect(res.overtimePaise).toBe(0);
    expect(res.lateFeePaise).toBe(0);
  });

  it('prevents double-charging overtime and late fees by default', () => {
    const res = calculateRental({
      rentalType: 'daily',
      startAt: '2026-12-01T09:00:00Z',
      expectedReturnAt: '2026-12-02T09:00:00Z',
      actualReturnAt: '2026-12-04T12:00:00Z', // 2 days + 3 hours late
      ratePaise: 50000,
      dailyRatePaise: 50000,
      rules: {
        ...DEMO_PRICING_RULES,
        rounding_mode: 'none',
        allow_combined_overtime_and_late_fee: false,
      },
    });

    expect(res.overdueDays).toBe(2);
    expect(res.lateFeePaise).toBe(20000); // 2 * ₹100
    expect(res.overtimePaise).toBe(0);
  });

  it('computes security deposit refund after authorized deductions', () => {
    const res = calculateRental({
      rentalType: 'daily',
      startAt: '2026-12-01T09:00:00Z',
      expectedReturnAt: '2026-12-02T09:00:00Z',
      ratePaise: 50000,
      dailyRatePaise: 50000,
      depositHeldPaise: 100000,
      depositDeductedPaise: 30000,
      rules: { ...DEMO_PRICING_RULES, rounding_mode: 'none' },
    });

    expect(res.depositRefundPaise).toBe(70000);
  });
});
