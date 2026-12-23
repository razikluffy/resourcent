import math
from dataclasses import dataclass
from datetime import datetime
from typing import Optional


@dataclass
class PricingConfig:
    billing_mode: str = "24_hour"  # "24_hour" | "calendar_day"
    half_day_hours: int = 4
    full_day_hours: int = 24
    grace_period_minutes: int = 30
    overtime_rate_percent: int = 15
    late_fee_per_day_paise: int = 10000
    minimum_rental_paise: int = 10000
    weekly_discount_percent: int = 10
    rounding_mode: str = "nearest_10"  # "none" | "nearest_10" | "ceil_10"
    allow_combined_overtime_and_late_fee: bool = False


def _apply_rounding(paise: int, mode: str) -> int:
    if mode == "none":
        return paise
    ten_rupees = 1000
    if mode == "nearest_10":
        return round(paise / ten_rupees) * ten_rupees
    if mode == "ceil_10":
        return math.ceil(paise / ten_rupees) * ten_rupees
    return paise


def _count_calendar_days(start: datetime, end: datetime) -> int:
    delta_days = (end.date() - start.date()).days
    return max(1, delta_days + 1)


def calculate_rental_deterministic(
    rental_type: str,
    start_at: datetime,
    expected_return_at: datetime,
    rate_paise: int,
    daily_rate_paise: int,
    config: PricingConfig,
    actual_return_at: Optional[datetime] = None,
    quantity: int = 1,
    transport_charges_paise: int = 0,
    damage_charges_paise: int = 0,
    manual_discount_paise: int = 0,
    advance_paid_paise: int = 0,
    additional_payments_paise: int = 0,
    deposit_held_paise: int = 0,
    deposit_deducted_paise: int = 0,
) -> dict:
    """
    Deterministic integer-paise rental calculator.
    AI models must never compute or modify financial totals directly.
    """
    actual = actual_return_at or expected_return_at
    qty = max(1, quantity)

    raw_seconds = max(0.0, (expected_return_at - start_at).total_seconds())
    duration_hours = max(1, math.ceil(raw_seconds / 3600))

    if rental_type == "hourly":
        billable_units = duration_hours
    elif rental_type == "half_day":
        billable_units = max(1, math.ceil(duration_hours / max(1, config.half_day_hours)))
    elif rental_type == "daily":
        if config.billing_mode == "calendar_day":
            billable_units = _count_calendar_days(start_at, expected_return_at)
        else:
            billable_units = max(1, math.ceil(duration_hours / max(1, config.full_day_hours)))
    elif rental_type == "weekly":
        days = max(1, math.ceil(duration_hours / max(1, config.full_day_hours)))
        billable_units = max(1, math.ceil(days / 7))
    else:
        billable_units = 1

    base_rental = max(rate_paise * billable_units * qty, config.minimum_rental_paise * qty)

    weekly_discount = 0
    if rental_type == "daily" and billable_units >= 7 and config.weekly_discount_percent > 0:
        weekly_discount = round((base_rental * config.weekly_discount_percent) / 100)

    overdue_seconds = max(0.0, (actual - expected_return_at).total_seconds())
    overdue_minutes = int(overdue_seconds // 60)
    billable_overdue_minutes = max(0, overdue_minutes - config.grace_period_minutes)

    overtime_paise = 0
    late_fee_paise = 0
    overdue_days = 0

    if billable_overdue_minutes > 0:
        overdue_hours = math.ceil(billable_overdue_minutes / 60)
        overdue_days = billable_overdue_minutes // (60 * 24)
        hourly_overtime = round((daily_rate_paise * config.overtime_rate_percent) / 100)

        if overdue_days == 0:
            overtime_paise = hourly_overtime * overdue_hours * qty
        else:
            late_fee_paise = config.late_fee_per_day_paise * overdue_days * qty
            if config.allow_combined_overtime_and_late_fee:
                remaining_hours = overdue_hours - (overdue_days * 24)
                if remaining_hours > 0:
                    overtime_paise = hourly_overtime * remaining_hours * qty

    gross_rental = (
        base_rental
        + overtime_paise
        + late_fee_paise
        + max(0, damage_charges_paise)
        + max(0, transport_charges_paise)
    )
    raw_total = max(0, gross_rental - (weekly_discount + max(0, manual_discount_paise)))
    total_rental = _apply_rounding(raw_total, config.rounding_mode)

    payments_received = max(0, advance_paid_paise) + max(0, additional_payments_paise)
    outstanding_rental = max(0, total_rental - payments_received)

    held = max(0, deposit_held_paise)
    deducted = min(held, max(0, deposit_deducted_paise))
    refund = max(0, held - deducted)

    return {
        "billable_units": billable_units,
        "duration_hours": duration_hours,
        "overdue_minutes": overdue_minutes,
        "overdue_days": overdue_days,
        "base_rental_paise": base_rental,
        "weekly_discount_paise": weekly_discount,
        "overtime_paise": overtime_paise,
        "late_fee_paise": late_fee_paise,
        "damage_charges_paise": max(0, damage_charges_paise),
        "transport_charges_paise": max(0, transport_charges_paise),
        "manual_discount_paise": max(0, manual_discount_paise),
        "gross_rental_paise": gross_rental,
        "total_rental_paise": total_rental,
        "total_payments_received_paise": payments_received,
        "outstanding_rental_paise": outstanding_rental,
        "deposit_held_paise": held,
        "deposit_deducted_paise": deducted,
        "deposit_refund_paise": refund,
    }
