from datetime import datetime, timezone
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.security import CurrentUser, get_current_user
from app.database.session import get_db
from app.models.entities import Machine, MaintenanceRecord, Rental
from app.schemas.domain import MaintenanceCreateRequest
from app.services.business_service import log_audit

router = APIRouter(prefix="/maintenance", tags=["Maintenance"])


@router.get("")
async def list_maintenance(
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    records = (await db.scalars(select(MaintenanceRecord).where(MaintenanceRecord.shop_id == user.shop_id))).all()
    machines = (await db.scalars(select(Machine).where(Machine.shop_id == user.shop_id))).all()
    rentals = (await db.scalars(select(Rental).where(Rental.shop_id == user.shop_id))).all()

    profitability = []
    for m in machines:
        income = sum(r.amount_paid_paise for r in rentals if any(i.machine_id == m.id for i in r.items))
        cost = sum(mt.repair_cost_paise for mt in records if mt.machine_id == m.id)
        net = income - cost
        recovery = min(100, max(0, round((net / m.purchase_price_paise) * 100))) if m.purchase_price_paise > 0 else 0
        profitability.append({
            "machine_id": m.id,
            "asset_code": m.asset_code,
            "name": m.name_en,
            "purchase_price_paise": m.purchase_price_paise,
            "rental_income_paise": income,
            "maintenance_cost_paise": cost,
            "net_profit_paise": net,
            "recovery_percent": recovery,
        })

    return {
        "records": records,
        "machines": machines,
        "profitability": sorted(profitability, key=lambda x: x["rental_income_paise"], reverse=True),
    }


@router.post("", status_code=201)
async def create_maintenance(
    data: MaintenanceCreateRequest,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    machine = await db.scalar(select(Machine).where(Machine.id == data.machine_id, Machine.shop_id == user.shop_id))
    if not machine:
        raise HTTPException(status_code=404, detail="Machine not found")

    record = MaintenanceRecord(
        id=f"mt-{uuid.uuid4().hex[:10]}",
        shop_id=user.shop_id,
        machine_id=machine.id,
        machine_name=machine.name_en,
        machine_asset_code=machine.asset_code,
        service_date=data.service_date or datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        repair_description=data.repair_description,
        technician_name=data.technician_name,
        spare_parts_used=data.spare_parts_used,
        repair_cost_paise=round(data.repair_cost_rupees * 100),
        downtime_days=data.downtime_days,
        status=data.status,
    )
    machine.status = "available" if data.status == "completed" else "under_maintenance"
    db.add(record)
    await log_audit(db, user.shop_id, user.user_id, user.full_name, "ADD_MAINTENANCE", "maintenance", f"Logged {machine.asset_code}")
    await db.commit()
    return {"record": record}


@router.patch("/{record_id}")
async def complete_maintenance(
    record_id: str,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    record = await db.scalar(
        select(MaintenanceRecord).where(MaintenanceRecord.id == record_id, MaintenanceRecord.shop_id == user.shop_id)
    )
    if not record:
        raise HTTPException(status_code=404, detail="Maintenance record not found")
    record.status = "completed"
    machine = await db.scalar(select(Machine).where(Machine.id == record.machine_id))
    if machine and machine.status == "under_maintenance":
        machine.status = "available"
    await db.commit()
    return {"record": record}
