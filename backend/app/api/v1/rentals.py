from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.security import CurrentUser, get_current_user
from app.database.session import get_db
from app.models.entities import Rental, Shop
from app.schemas.domain import (
    RentalCalculateRequest,
    RentalCreateRequest,
    RentalExtendRequest,
    RentalReturnRequest,
)
from app.services.business_service import (
    create_rental_service,
    get_pricing_config,
    log_audit,
    process_return_service,
)
from app.services.rental_calculator import calculate_rental_deterministic

router = APIRouter(prefix="/rentals", tags=["Rentals & Returns"])


@router.get("")
async def list_rentals(
    status: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rentals = (await db.scalars(select(Rental).where(Rental.shop_id == user.shop_id))).all()
    shop = await db.scalar(select(Shop).where(Shop.id == user.shop_id))
    config = await get_pricing_config(db, user.shop_id)
    now = datetime.now(timezone.utc)

    if status and status != "all":
        if status == "overdue":
            rentals = [
                r
                for r in rentals
                if r.status == "overdue"
                or (
                    r.status in ("active", "partial_return")
                    and (r.expected_return_at if r.expected_return_at.tzinfo else r.expected_return_at.replace(tzinfo=timezone.utc)) < now
                )
            ]
        else:
            rentals = [r for r in rentals if r.status == status]

    if q:
        ql = q.lower().strip()
        rentals = [
            r
            for r in rentals
            if ql in r.rental_number.lower()
            or ql in (r.customer_name or "").lower()
            or ql in (r.customer_phone or "")
            or any(ql in (i.machine_asset_code or "").lower() or ql in (i.machine_name or "").lower() for i in r.items)
        ]

    return {"rentals": rentals, "shop": shop, "pricing_rules": config.__dict__}


@router.get("/overdue")
async def list_overdue_rentals(
    filter: str = Query(default="all"),
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rentals = (
        await db.scalars(
            select(Rental).where(
                Rental.shop_id == user.shop_id,
                Rental.status.in_(["active", "overdue", "partial_return"]),
            )
        )
    ).all()
    now = datetime.now(timezone.utc)
    out = []
    for r in rentals:
        exp = r.expected_return_at if r.expected_return_at.tzinfo else r.expected_return_at.replace(tzinfo=timezone.utc)
        overdue_days = max(0, (now - exp).days)
        is_due_today = exp.date() == now.date()
        if filter == "due_today" and not is_due_today:
            continue
        if filter == "1d" and overdue_days < 1:
            continue
        if filter == "3d" and overdue_days < 3:
            continue
        if filter == "7d" and overdue_days < 7:
            continue
        if filter == "30d" and overdue_days < 30:
            continue
        out.append({"rental": r, "overdue_days": overdue_days, "is_due_today": is_due_today})
    return {"rentals": sorted(out, key=lambda x: x["overdue_days"], reverse=True)}


@router.post("/calculate")
async def calculate_rental_endpoint(
    data: RentalCalculateRequest,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    config = await get_pricing_config(db, user.shop_id)
    return calculate_rental_deterministic(
        rental_type=data.rental_type,
        start_at=data.start_at,
        expected_return_at=data.expected_return_at,
        actual_return_at=data.actual_return_at,
        rate_paise=data.rate_paise,
        daily_rate_paise=data.daily_rate_paise,
        config=config,
        quantity=data.quantity,
        transport_charges_paise=data.transport_charges_paise,
        damage_charges_paise=data.damage_charges_paise,
        manual_discount_paise=data.manual_discount_paise,
        advance_paid_paise=data.advance_paid_paise,
        additional_payments_paise=data.additional_payments_paise,
        deposit_held_paise=data.deposit_held_paise,
        deposit_deducted_paise=data.deposit_deducted_paise,
    )


@router.post("", status_code=201)
async def create_rental(
    data: RentalCreateRequest,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rental = await create_rental_service(db, user.shop_id, user.user_id, user.full_name, data)
    return {"rental": rental}


@router.post("/{rental_id}/return")
async def return_rental(
    rental_id: str,
    data: RentalReturnRequest,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rental = await process_return_service(
        db, user.shop_id, user.user_id, user.full_name, rental_id, data
    )
    return {"rental": rental}


@router.post("/{rental_id}/extend")
async def extend_rental(
    rental_id: str,
    data: RentalExtendRequest,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rental = await db.scalar(select(Rental).where(Rental.id == rental_id, Rental.shop_id == user.shop_id))
    if not rental:
        raise HTTPException(status_code=404, detail="Rental not found")
    rental.expected_return_at = data.new_expected_return_at
    if rental.status == "overdue" and data.new_expected_return_at > datetime.now(timezone.utc):
        rental.status = "active"
    await log_audit(
        db, user.shop_id, user.user_id, user.full_name, "EXTEND_RENTAL", "rental", f"Extended {rental.rental_number}", rental.id
    )
    await db.commit()
    return {"rental": rental}
