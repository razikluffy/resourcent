import type { RentalPricingRules, RentalType } from '@/types/database';

export interface RentalCalculationInput {
  rentalType: RentalType;
  startAt: string | Date;
  expectedReturnAt: string | Date;
  actualReturnAt?: string | Date;
  /** Per-unit rate in integer paise for the selected rentalType */
  ratePaise: number;
  /** Daily rate in integer paise (used for overtime / multi-day calculations) */
  dailyRatePaise: number;
  quantity?: number;
  transportChargesPaise?: number;
  damageChargesPaise?: number;
  manualDiscountPaise?: number;
  advancePaidPaise?: number;
  additionalPaymentsPaise?: number;
  depositHeldPaise?: number;
  depositDeductedPaise?: number;
  rules: RentalPricingRules;
}

export interface RentalCalculationResult {
  billableUnits: number;
  durationHours: number;
  overdueMinutes: number;
  overdueDays: number;
  baseRentalPaise: number;
  weeklyDiscountPaise: number;
  overtimePaise: number;
  lateFeePaise: number;
  damageChargesPaise: number;
  transportChargesPaise: number;
  manualDiscountPaise: number;
  grossRentalPaise: number;
  totalRentalPaise: number;
  totalPaymentsReceivedPaise: number;
  outstandingRentalPaise: number;
  depositHeldPaise: number;
  depositDeductedPaise: number;
  depositRefundPaise: number;
}

function applyRounding(paise: number, mode: RentalPricingRules['rounding_mode']): number {
  if (mode === 'none') return paise;
  const tenRupeesInPaise = 1000;
  if (mode === 'nearest_10') {
    return Math.round(paise / tenRupeesInPaise) * tenRupeesInPaise;
  }
  if (mode === 'ceil_10') {
    return Math.ceil(paise / tenRupeesInPaise) * tenRupeesInPaise;
  }
  return paise;
}

function countCalendarDays(start: Date, end: Date): number {
  const startMidnight = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
  const endMidnight = new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime();
  const diffDays = Math.round((endMidnight - startMidnight) / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays + 1);
}

/**
 * Deterministic rental calculation engine using integer paise arithmetic.
 * Never depends on AI. Keeps refundable security deposits strictly separate from rental income.
 */
export function calculateRental(input: RentalCalculationInput): RentalCalculationResult {
  const start = typeof input.startAt === 'string' ? new Date(input.startAt) : input.startAt;
  const expected =
    typeof input.expectedReturnAt === 'string'
      ? new Date(input.expectedReturnAt)
      : input.expectedReturnAt;
  const actual = input.actualReturnAt
    ? typeof input.actualReturnAt === 'string'
      ? new Date(input.actualReturnAt)
      : input.actualReturnAt
    : expected;

  const qty = Math.max(1, input.quantity ?? 1);
  const rules = input.rules;

  const rawDurationMs = Math.max(0, expected.getTime() - start.getTime());
  const durationHours = Math.max(1, Math.ceil(rawDurationMs / (1000 * 60 * 60)));

  let billableUnits = 1;
  if (input.rentalType === 'hourly') {
    billableUnits = durationHours;
  } else if (input.rentalType === 'half_day') {
    billableUnits = Math.max(1, Math.ceil(durationHours / Math.max(1, rules.half_day_hours)));
  } else if (input.rentalType === 'daily') {
    if (rules.billing_mode === 'calendar_day') {
      billableUnits = countCalendarDays(start, expected);
    } else {
      billableUnits = Math.max(1, Math.ceil(durationHours / Math.max(1, rules.full_day_hours)));
    }
  } else if (input.rentalType === 'weekly') {
    const days = Math.max(1, Math.ceil(durationHours / Math.max(1, rules.full_day_hours)));
    billableUnits = Math.max(1, Math.ceil(days / 7));
  } else {
    billableUnits = 1;
  }

  let baseRentalPaise = input.ratePaise * billableUnits * qty;
  if (baseRentalPaise < rules.minimum_rental_paise * qty) {
    baseRentalPaise = rules.minimum_rental_paise * qty;
  }

  // Weekly discount applies to daily rentals >= 7 days
  let weeklyDiscountPaise = 0;
  if (input.rentalType === 'daily' && billableUnits >= 7 && rules.weekly_discount_percent > 0) {
    weeklyDiscountPaise = Math.round((baseRentalPaise * rules.weekly_discount_percent) / 100);
  }

  // Overdue / Overtime & Late Fees
  const overdueMs = Math.max(0, actual.getTime() - expected.getTime());
  const overdueMinutes = Math.floor(overdueMs / (1000 * 60));
  const billableOverdueMinutes = Math.max(0, overdueMinutes - rules.grace_period_minutes);

  let overtimePaise = 0;
  let lateFeePaise = 0;
  let overdueDays = 0;

  if (billableOverdueMinutes > 0) {
    const overdueHours = Math.ceil(billableOverdueMinutes / 60);
    overdueDays = Math.floor(billableOverdueMinutes / (60 * 24));

    if (overdueDays === 0) {
      // Less than 24 hours past grace period -> overtime charge
      const hourlyOvertime = Math.round(
        (input.dailyRatePaise * rules.overtime_rate_percent) / 100
      );
      overtimePaise = hourlyOvertime * overdueHours * qty;
    } else {
      // 1 or more full days late -> late fee per day (and optionally overtime if explicitly configured)
      lateFeePaise = rules.late_fee_per_day_paise * overdueDays * qty;
      if (rules.allow_combined_overtime_and_late_fee) {
        const remainingHours = overdueHours - overdueDays * 24;
        if (remainingHours > 0) {
          const hourlyOvertime = Math.round(
            (input.dailyRatePaise * rules.overtime_rate_percent) / 100
          );
          overtimePaise = hourlyOvertime * remainingHours * qty;
        }
      }
    }
  }

  const damageChargesPaise = Math.max(0, input.damageChargesPaise ?? 0);
  const transportChargesPaise = Math.max(0, input.transportChargesPaise ?? 0);
  const manualDiscountPaise = Math.max(0, input.manualDiscountPaise ?? 0);

  const grossRentalPaise =
    baseRentalPaise + overtimePaise + lateFeePaise + damageChargesPaise + transportChargesPaise;
  const totalDiscounts = weeklyDiscountPaise + manualDiscountPaise;
  const rawTotal = Math.max(0, grossRentalPaise - totalDiscounts);
  const totalRentalPaise = applyRounding(rawTotal, rules.rounding_mode);

  const totalPaymentsReceivedPaise =
    Math.max(0, input.advancePaidPaise ?? 0) + Math.max(0, input.additionalPaymentsPaise ?? 0);

  const outstandingRentalPaise = Math.max(0, totalRentalPaise - totalPaymentsReceivedPaise);

  // Security deposit is strictly separated from rental income
  const depositHeldPaise = Math.max(0, input.depositHeldPaise ?? 0);
  const depositDeductedPaise = Math.min(
    depositHeldPaise,
    Math.max(0, input.depositDeductedPaise ?? 0)
  );
  const depositRefundPaise = Math.max(0, depositHeldPaise - depositDeductedPaise);

  return {
    billableUnits,
    durationHours,
    overdueMinutes,
    overdueDays,
    baseRentalPaise,
    weeklyDiscountPaise,
    overtimePaise,
    lateFeePaise,
    damageChargesPaise,
    transportChargesPaise,
    manualDiscountPaise,
    grossRentalPaise,
    totalRentalPaise,
    totalPaymentsReceivedPaise,
    outstandingRentalPaise,
    depositHeldPaise,
    depositDeductedPaise,
    depositRefundPaise,
  };
}
