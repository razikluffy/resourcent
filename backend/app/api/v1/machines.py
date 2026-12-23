from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.security import CurrentUser, get_current_user
from app.database.session import get_db
from app.models.entities import Category, Machine, SparePart
from app.schemas.domain import MachineCreate, MachineUpdate
from app.services.business_service import add_machines_service

router = APIRouter(prefix="/machines", tags=["Machines"])


@router.get("")
async def list_machines(
    status: Optional[str] = Query(default=None),
    category_id: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    machines = (
        await db.scalars(
            select(Machine).where(Machine.shop_id == user.shop_id, Machine.deleted_at.is_(None))
        )
    ).all()
    categories = (await db.scalars(select(Category).where(Category.shop_id == user.shop_id))).all()
    spare_parts = (await db.scalars(select(SparePart).where(SparePart.shop_id == user.shop_id))).all()

    if status and status != "all":
        if status == "repair":
            machines = [m for m in machines if m.status in ("under_maintenance", "damaged")]
        else:
            machines = [m for m in machines if m.status == status]
    if category_id and category_id != "all":
        machines = [m for m in machines if m.category_id == category_id]
    if q:
        ql = q.lower().strip()
        machines = [
            m
            for m in machines
            if ql in m.name_en.lower()
            or ql in m.name_ta.lower()
            or ql in m.asset_code.lower()
            or ql in m.brand.lower()
        ]

    return {"machines": machines, "categories": categories, "spare_parts": spare_parts}


@router.post("", status_code=201)
async def create_machine(
    data: MachineCreate,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    created = await add_machines_service(db, user.shop_id, user.user_id, user.full_name, data)
    return {"machines": created}


@router.post("/bulk", status_code=201)
async def create_machines_bulk(
    data: MachineCreate,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    created = await add_machines_service(db, user.shop_id, user.user_id, user.full_name, data)
    return {"machines": created, "count": len(created)}


@router.patch("/{machine_id}")
async def update_machine(
    machine_id: str,
    data: MachineUpdate,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    machine = await db.scalar(
        select(Machine).where(Machine.id == machine_id, Machine.shop_id == user.shop_id)
    )
    if not machine:
        raise HTTPException(status_code=404, detail="Machine not found")

    if data.name_en is not None:
        machine.name_en = data.name_en
    if data.name_ta is not None:
        machine.name_ta = data.name_ta
    if data.daily_rate_rupees is not None:
        machine.daily_rate_paise = round(data.daily_rate_rupees * 100)
    if data.security_deposit_rupees is not None:
        machine.security_deposit_paise = round(data.security_deposit_rupees * 100)
    if data.status is not None:
        machine.status = data.status
    if data.storage_location is not None:
        machine.storage_location = data.storage_location
    if data.physical_condition is not None:
        machine.physical_condition = data.physical_condition
    if data.notes is not None:
        machine.notes = data.notes

    await db.commit()
    return {"machine": machine}
