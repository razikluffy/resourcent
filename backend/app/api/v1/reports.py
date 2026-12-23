from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.security import CurrentUser, get_current_user, require_owner
from app.database.session import get_db
from app.models.entities import Customer, Machine, Payment, Rental, SparePart

router = APIRouter(tags=["Dashboard & Reports"])


@router.get("/dashboard")
async def get_dashboard(
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    machines = (await db.scalars(select(Machine).where(Machine.shop_id == user.shop_id))).all()
    rentals = (await db.scalars(select(Rental).where(Rental.shop_id == user.shop_id))).all()
    customers = (await db.scalars(select(Customer).where(Customer.shop_id == user.shop_id))).all()
    payments = (await db.scalars(select(Payment).where(Payment.shop_id == user.shop_id))).all()
    spare_parts = (await db.scalars(select(SparePart).where(SparePart.shop_id == user.shop_id))).all()

    now = datetime.now(timezone.utc)
    today = now.date()

    total_machines = len(machines)
    available = sum(1 for m in machines if m.status == "available")
    rented = sum(1 for m in machines if m.status == "rented")
    under_repair = sum(1 for m in machines if m.status in ("under_maintenance", "damaged"))

    overdue_rentals = [
        r
        for r in rentals
        if r.status == "overdue"
        or (
            r.status in ("active", "partial_return")
            and (r.expected_return_at if r.expected_return_at.tzinfo else r.expected_return_at.replace(tzinfo=timezone.utc)) < now
        )
    ]
    overdue_machines = sum(sum(1 for i in r.items if i.status == "rented") for r in overdue_rentals)

    today_income = sum(p.amount_paise for p in payments if p.paid_at and p.paid_at.date() == today)
    monthly_rev = sum(
        p.amount_paise for p in payments if p.paid_at and p.paid_at.month == now.month and p.paid_at.year == now.year
    )
    outstanding = sum(c.outstanding_balance_paise for c in customers)
    deposits_held = sum(
        max(0, r.deposit_held_paise - r.deposit_refunded_paise)
        for r in rentals
        if r.status not in ("completed", "cancelled")
    )
    low_stock = [sp for sp in spare_parts if sp.quantity <= sp.min_stock_threshold]
    utilization = round((rented / total_machines) * 100) if total_machines > 0 else 0

    revenue_chart = []
    for offset in range(6, -1, -1):
        d = (now - timedelta(days=offset)).date()
        inc = sum(p.amount_paise for p in payments if p.paid_at and p.paid_at.date() == d)
        revenue_chart.append({"date": d.strftime("%d %b"), "income": inc // 100})

    return {
        "kpis": {
            "total_machines": total_machines,
            "available_machines": available,
            "rented_machines": rented,
            "overdue_machines": overdue_machines,
            "under_repair": under_repair,
            "today_income_paise": today_income,
            "monthly_revenue_paise": monthly_rev,
            "outstanding_payments_paise": outstanding,
            "deposits_held_paise": deposits_held,
            "low_stock_count": len(low_stock),
            "utilization_percent": utilization,
        },
        "recent_transactions": rentals[:6],
        "overdue_customers": overdue_rentals[:6],
        "low_stock_alerts": low_stock,
        "revenue_chart": revenue_chart,
    }


@router.get("/reports/revenue")
async def get_revenue_report(
    user: CurrentUser = Depends(require_owner),
    db: AsyncSession = Depends(get_db),
):
    rentals = (await db.scalars(select(Rental).where(Rental.shop_id == user.shop_id))).all()
    return {
        "rentals": rentals,
        "total_revenue_paise": sum(r.total_amount_paise for r in rentals),
        "cash_collected_paise": sum(r.amount_paid_paise for r in rentals),
        "outstanding_paise": sum(r.outstanding_paise for r in rentals),
        "deposits_held_paise": sum(r.deposit_held_paise for r in rentals if r.status != "completed"),
    }


@router.get("/reports/stock")
async def get_stock_report(
    user: CurrentUser = Depends(require_owner),
    db: AsyncSession = Depends(get_db),
):
    machines = (await db.scalars(select(Machine).where(Machine.shop_id == user.shop_id))).all()
    return {"total": len(machines), "machines": machines}
