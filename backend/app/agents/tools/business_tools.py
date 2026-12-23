from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.entities import Category, Customer, Machine, MaintenanceRecord, Payment, Rental


def _fmt_inr(paise: int) -> str:
    return f"₹{paise // 100:,}"


async def get_machine_stock(db: AsyncSession, shop_id: str, query: Optional[str] = None) -> dict:
    machines = (
        await db.scalars(
            select(Machine).where(Machine.shop_id == shop_id, Machine.status == "available")
        )
    ).all()
    if query:
        q = query.lower()
        machines = [
            m for m in machines
            if q in m.name_en.lower() or q in (m.category_name or "").lower() or q in m.brand.lower()
        ]
    return {
        "count": len(machines),
        "machines": [
            {"asset_code": m.asset_code, "name": m.name_en, "daily_rate": _fmt_inr(m.daily_rate_paise)}
            for m in machines
        ],
    }


async def search_machine(db: AsyncSession, shop_id: str, query: str) -> list[dict]:
    q = query.lower()
    machines = (await db.scalars(select(Machine).where(Machine.shop_id == shop_id))).all()
    return [
        {
            "asset_code": m.asset_code,
            "name": m.name_en,
            "status": m.status,
            "daily_rate": _fmt_inr(m.daily_rate_paise),
        }
        for m in machines
        if q in m.name_en.lower() or q in m.asset_code.lower() or q in m.brand.lower()
    ]


async def get_customer(db: AsyncSession, shop_id: str, query: str) -> list[dict]:
    q = query.lower()
    custs = (await db.scalars(select(Customer).where(Customer.shop_id == shop_id))).all()
    return [
        {
            "customer_code": c.customer_code,
            "full_name": c.full_name,
            "phone": c.phone,
            "outstanding": _fmt_inr(c.outstanding_balance_paise),
        }
        for c in custs
        if q in c.full_name.lower() or q in c.phone
    ]


async def get_active_rentals(db: AsyncSession, shop_id: str, min_days: int = 0) -> list[dict]:
    rentals = (
        await db.scalars(
            select(Rental).where(
                Rental.shop_id == shop_id,
                Rental.status.in_(["active", "overdue", "partial_return"]),
            )
        )
    ).all()
    now = datetime.now(timezone.utc)
    result = []
    for r in rentals:
        start = r.start_at if r.start_at.tzinfo else r.start_at.replace(tzinfo=timezone.utc)
        days_out = (now - start).days
        if days_out >= min_days:
            result.append({
                "rental_number": r.rental_number,
                "customer": r.customer_name,
                "machines": ", ".join(i.machine_asset_code or "" for i in r.items if i.status == "rented"),
                "outstanding": _fmt_inr(r.outstanding_paise),
                "status": r.status,
            })
    return result


async def get_overdue_machines(db: AsyncSession, shop_id: str) -> list[dict]:
    rentals = (
        await db.scalars(
            select(Rental).where(
                Rental.shop_id == shop_id,
                Rental.status.in_(["active", "overdue", "partial_return"]),
            )
        )
    ).all()
    now = datetime.now(timezone.utc)
    out = []
    for r in rentals:
        exp = r.expected_return_at if r.expected_return_at.tzinfo else r.expected_return_at.replace(tzinfo=timezone.utc)
        if r.status == "overdue" or exp < now:
            out.append({
                "rental_number": r.rental_number,
                "customer": r.customer_name,
                "phone": r.customer_phone,
                "overdue_days": max(1, (now - exp).days),
                "outstanding": _fmt_inr(r.outstanding_paise),
            })
    return out


async def get_daily_collection(db: AsyncSession, shop_id: str) -> dict:
    payments = (await db.scalars(select(Payment).where(Payment.shop_id == shop_id))).all()
    today = datetime.now(timezone.utc).date()
    total = sum(
        p.amount_paise
        for p in payments
        if (p.paid_at.date() if p.paid_at else today) == today
    )
    return {"today_collection": _fmt_inr(total), "today_paise": total}


async def get_monthly_revenue(db: AsyncSession, shop_id: str) -> dict:
    payments = (await db.scalars(select(Payment).where(Payment.shop_id == shop_id))).all()
    now = datetime.now(timezone.utc)
    total = sum(
        p.amount_paise
        for p in payments
        if p.paid_at and p.paid_at.month == now.month and p.paid_at.year == now.year
    )
    return {"monthly_revenue": _fmt_inr(total), "monthly_paise": total}


async def get_pending_payments(db: AsyncSession, shop_id: str) -> list[dict]:
    custs = (
        await db.scalars(
            select(Customer).where(Customer.shop_id == shop_id, Customer.outstanding_balance_paise > 0)
        )
    ).all()
    return [
        {"customer": c.full_name, "phone": c.phone, "outstanding": _fmt_inr(c.outstanding_balance_paise)}
        for c in custs
    ]


async def get_maintenance_details(db: AsyncSession, shop_id: str) -> dict:
    records = (await db.scalars(select(MaintenanceRecord).where(MaintenanceRecord.shop_id == shop_id))).all()
    machines = (
        await db.scalars(
            select(Machine).where(Machine.shop_id == shop_id, Machine.status == "under_maintenance")
        )
    ).all()
    return {
        "under_repair_count": len(machines),
        "machines": [{"asset_code": m.asset_code, "name": m.name_en} for m in machines],
        "recent_logs": len(records),
    }


async def add_machine_draft(
    db: AsyncSession, shop_id: str, name_en: str, brand: str, quantity: int, daily_rate_rupees: int
) -> dict:
    cats = (await db.scalars(select(Category).where(Category.shop_id == shop_id))).all()
    cat = next((c for c in cats if "drill" in name_en.lower() and "drill" in c.name_en.lower()), cats[0])
    return {
        "id": f"draft-{int(datetime.now().timestamp())}",
        "action_type": "add_machines",
        "title": "Confirm New Machine Stock Entry",
        "summary_lines": [
            {"label": "Machine", "value": f"{brand} {name_en}"},
            {"label": "Category", "value": cat.name_en},
            {"label": "Quantity", "value": str(quantity)},
            {"label": "Daily Rental", "value": f"₹{daily_rate_rupees}"},
        ],
        "payload": {
            "category_id": cat.id,
            "name_en": name_en,
            "name_ta": cat.name_ta,
            "brand": brand,
            "daily_rate_rupees": daily_rate_rupees,
            "security_deposit_rupees": max(500, daily_rate_rupees * 2),
            "quantity": quantity,
        },
    }


async def return_machine_draft(db: AsyncSession, shop_id: str, customer_query: str) -> dict:
    rentals = (
        await db.scalars(
            select(Rental).where(
                Rental.shop_id == shop_id,
                Rental.status.in_(["active", "overdue", "partial_return"]),
            )
        )
    ).all()
    q = customer_query.lower().strip()
    matches = [r for r in rentals if q in (r.customer_name or "").lower()]
    exact = [r for r in matches if (r.customer_name or "").lower() == q]
    candidates = exact or matches
    if not candidates:
        return {"error": f"No active rental found for '{customer_query}'."}
    r = candidates[0]
    machine_ids = [i.machine_id for i in r.items if i.status == "rented"]
    return {
        "confirmation": {
            "id": f"draft-{int(datetime.now().timestamp())}",
            "action_type": "process_return",
            "title": f"Confirm Return — {r.rental_number}",
            "summary_lines": [
                {"label": "Customer", "value": f"{r.customer_name} ({r.customer_phone})"},
                {"label": "Machines", "value": ", ".join(i.machine_asset_code or "" for i in r.items if i.status == "rented")},
                {"label": "Outstanding", "value": _fmt_inr(r.outstanding_paise)},
                {"label": "Deposit Held", "value": _fmt_inr(r.deposit_held_paise)},
            ],
            "payload": {
                "rental_id": r.id,
                "machine_ids": machine_ids,
                "return_condition": "good",
                "damage_charges_paise": 0,
                "payment_collected_paise": r.outstanding_paise,
                "payment_method": "cash",
                "deposit_deducted_paise": 0,
                "deposit_refunded_paise": r.deposit_held_paise,
            },
        }
    }
