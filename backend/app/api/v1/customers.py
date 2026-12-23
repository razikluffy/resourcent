from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.security import CurrentUser, get_current_user
from app.database.session import get_db
from app.models.entities import Customer
from app.schemas.domain import CustomerCreate
from app.services.business_service import create_customer_service

router = APIRouter(prefix="/customers", tags=["Customers"])


@router.get("")
async def list_customers(
    q: Optional[str] = Query(default=None),
    pending: bool = Query(default=False),
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    customers = (await db.scalars(select(Customer).where(Customer.shop_id == user.shop_id))).all()
    if pending:
        customers = [c for c in customers if c.outstanding_balance_paise > 0]
    if q:
        ql = q.lower().strip()
        customers = [
            c
            for c in customers
            if ql in c.full_name.lower()
            or ql in c.phone.lower()
            or ql in c.customer_code.lower()
            or ql in (c.village_or_city or "").lower()
            or ql in (c.company_name or "").lower()
        ]
    return {"customers": customers}


@router.post("", status_code=201)
async def create_customer(
    data: CustomerCreate,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    customer = await create_customer_service(db, user.shop_id, user.user_id, user.full_name, data)
    return {"customer": customer}
