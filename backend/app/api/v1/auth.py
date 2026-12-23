from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.security import CurrentUser, get_current_user, require_owner
from app.database.session import get_db
from app.models.entities import ApplicationSetting, AuditLog, RentalPricingRule, Shop

router = APIRouter(tags=["Auth & Settings"])


@router.get("/auth/me")
async def get_me(user: CurrentUser = Depends(get_current_user)):
    return {
        "user_id": user.user_id,
        "shop_id": user.shop_id,
        "role": user.role,
        "full_name": user.full_name,
    }


@router.get("/settings")
async def get_settings(
    user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    shop = await db.scalar(select(Shop).where(Shop.id == user.shop_id))
    rules = await db.scalar(select(RentalPricingRule).where(RentalPricingRule.shop_id == user.shop_id))
    app_settings = await db.scalar(
        select(ApplicationSetting).where(ApplicationSetting.shop_id == user.shop_id)
    )
    logs = []
    if user.role == "owner":
        logs = (await db.scalars(select(AuditLog).where(AuditLog.shop_id == user.shop_id))).all()
    return {
        "shop": shop,
        "pricing_rules": rules,
        "settings": app_settings,
        "audit_logs": logs[:50],
    }


@router.patch("/settings")
async def update_settings(
    payload: dict,
    user: CurrentUser = Depends(require_owner),
    db: AsyncSession = Depends(get_db),
):
    if "shop" in payload and isinstance(payload["shop"], dict):
        shop = await db.scalar(select(Shop).where(Shop.id == user.shop_id))
        if shop:
            for k in (
                "name",
                "name_ta",
                "owner_name",
                "phone",
                "alternate_phone",
                "address",
                "city",
                "state",
                "gst_number",
                "terms_and_conditions",
            ):
                if k in payload["shop"]:
                    setattr(shop, k, payload["shop"][k])
    if "pricing_rules" in payload:
        rules = await db.scalar(
            select(RentalPricingRule).where(RentalPricingRule.shop_id == user.shop_id)
        )
        if rules:
            for k, v in payload["pricing_rules"].items():
                if hasattr(rules, k):
                    setattr(rules, k, v)
    if "settings" in payload:
        app_set = await db.scalar(
            select(ApplicationSetting).where(ApplicationSetting.shop_id == user.shop_id)
        )
        if app_set:
            for k, v in payload["settings"].items():
                if hasattr(app_set, k):
                    setattr(app_set, k, v)
    await db.commit()
    return {"status": "updated"}
