from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.security import CurrentUser, get_current_user
from app.database.session import get_db
from app.models.entities import Customer, Payment
from app.schemas.domain import PaymentCreateRequest
from app.services.business_service import record_payment_service

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.get("")
async def list_payments(
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    payments = (await db.scalars(select(Payment).where(Payment.shop_id == user.shop_id))).all()
    customers_due = (
        await db.scalars(
            select(Customer).where(Customer.shop_id == user.shop_id, Customer.outstanding_balance_paise > 0)
        )
    ).all()
    return {"payments": payments, "customers_with_balance": customers_due}


@router.post("", status_code=201)
async def create_payment(
    data: PaymentCreateRequest,
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    payment = await record_payment_service(db, user.shop_id, user.user_id, user.full_name, data)
    return {"payment": payment}
