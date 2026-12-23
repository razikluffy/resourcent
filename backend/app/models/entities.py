from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Shop(Base):
    __tablename__ = "shops"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    name_ta: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    owner_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(30))
    alternate_phone: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    address: Mapped[str] = mapped_column(Text)
    city: Mapped[str] = mapped_column(String(100), default="Coimbatore")
    state: Mapped[str] = mapped_column(String(100), default="Tamil Nadu")
    gst_number: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    currency: Mapped[str] = mapped_column(String(10), default="INR")
    timezone: Mapped[str] = mapped_column(String(50), default="Asia/Kolkata")
    terms_and_conditions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class Role(Base):
    __tablename__ = "roles"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(32), unique=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    permissions: Mapped[dict] = mapped_column(JSON, default=dict)


class Profile(Base):
    __tablename__ = "profiles"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    full_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    preferred_language: Mapped[str] = mapped_column(String(20), default="en")
    simplified_mode: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ShopMember(Base):
    __tablename__ = "shop_members"
    __table_args__ = (UniqueConstraint("shop_id", "user_id", name="uq_shop_member"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    shop_id: Mapped[str] = mapped_column(ForeignKey("shops.id", ondelete="CASCADE"))
    user_id: Mapped[str] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    role_id: Mapped[str] = mapped_column(ForeignKey("roles.id"))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class Category(Base):
    __tablename__ = "categories"
    __table_args__ = (UniqueConstraint("shop_id", "name_en", name="uq_shop_category"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    shop_id: Mapped[str] = mapped_column(ForeignKey("shops.id", ondelete="CASCADE"))
    name_en: Mapped[str] = mapped_column(String(120))
    name_ta: Mapped[str] = mapped_column(String(120))
    code_prefix: Mapped[str] = mapped_column(String(10))
    is_custom: Mapped[bool] = mapped_column(Boolean, default=False)


class Machine(Base):
    __tablename__ = "machines"
    __table_args__ = (UniqueConstraint("shop_id", "asset_code", name="uq_shop_asset_code"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    shop_id: Mapped[str] = mapped_column(ForeignKey("shops.id", ondelete="CASCADE"), index=True)
    category_id: Mapped[str] = mapped_column(ForeignKey("categories.id"))
    category_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    asset_code: Mapped[str] = mapped_column(String(30), index=True)
    name_en: Mapped[str] = mapped_column(String(160))
    name_ta: Mapped[str] = mapped_column(String(160))
    brand: Mapped[str] = mapped_column(String(80))
    model_number: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    serial_number: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    purchase_date: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    purchase_price_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    hourly_rate_paise: Mapped[int] = mapped_column(Integer, default=0)
    half_day_rate_paise: Mapped[int] = mapped_column(Integer, default=0)
    daily_rate_paise: Mapped[int] = mapped_column(Integer, default=0)
    weekly_rate_paise: Mapped[int] = mapped_column(Integer, default=0)
    security_deposit_paise: Mapped[int] = mapped_column(Integer, default=0)
    image_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    accessories: Mapped[list] = mapped_column(JSON, default=list)
    physical_condition: Mapped[str] = mapped_column(String(50), default="Good")
    storage_location: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="available", index=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    qr_code_payload: Mapped[str] = mapped_column(Text)
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class SparePart(Base):
    __tablename__ = "spare_parts"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    shop_id: Mapped[str] = mapped_column(ForeignKey("shops.id", ondelete="CASCADE"))
    sku: Mapped[str] = mapped_column(String(40))
    name_en: Mapped[str] = mapped_column(String(120))
    name_ta: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    category: Mapped[str] = mapped_column(String(60), default="Spare Part")
    quantity: Mapped[int] = mapped_column(Integer, default=0)
    min_stock_threshold: Mapped[int] = mapped_column(Integer, default=5)
    unit: Mapped[str] = mapped_column(String(20), default="pcs")
    unit_price_paise: Mapped[int] = mapped_column(Integer, default=0)


class Customer(Base):
    __tablename__ = "customers"
    __table_args__ = (
        UniqueConstraint("shop_id", "phone", name="uq_shop_customer_phone"),
        UniqueConstraint("shop_id", "customer_code", name="uq_shop_customer_code"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    shop_id: Mapped[str] = mapped_column(ForeignKey("shops.id", ondelete="CASCADE"), index=True)
    customer_code: Mapped[str] = mapped_column(String(30))
    full_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(30))
    alternate_phone: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    village_or_city: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    company_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    outstanding_balance_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    total_paid_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    late_returns_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Rental(Base):
    __tablename__ = "rentals"
    __table_args__ = (UniqueConstraint("shop_id", "rental_number", name="uq_shop_rental_number"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    shop_id: Mapped[str] = mapped_column(ForeignKey("shops.id", ondelete="CASCADE"), index=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id"))
    customer_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    customer_phone: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    rental_number: Mapped[str] = mapped_column(String(40))
    rental_type: Mapped[str] = mapped_column(String(20))
    start_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expected_return_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    actual_return_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="active", index=True)
    subtotal_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    overtime_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    late_fee_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    damage_charges_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    transport_charges_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    discount_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    total_amount_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    advance_paid_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    amount_paid_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    outstanding_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    deposit_held_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    deposit_refunded_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    deposit_deducted_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    pricing_snapshot: Mapped[dict] = mapped_column(JSON, default=dict)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    last_reminder_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    items: Mapped[list["RentalItem"]] = relationship(
        cascade="all, delete-orphan", lazy="selectin"
    )


class RentalItem(Base):
    __tablename__ = "rental_items"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    rental_id: Mapped[str] = mapped_column(ForeignKey("rentals.id", ondelete="CASCADE"))
    machine_id: Mapped[str] = mapped_column(ForeignKey("machines.id"))
    machine_name: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    machine_asset_code: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    rate_paise: Mapped[int] = mapped_column(Integer)
    deposit_paise: Mapped[int] = mapped_column(Integer, default=0)
    accessories_issued: Mapped[list] = mapped_column(JSON, default=list)
    issue_condition: Mapped[str] = mapped_column(String(40), default="good")
    status: Mapped[str] = mapped_column(String(20), default="rented")
    returned_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    shop_id: Mapped[str] = mapped_column(ForeignKey("shops.id", ondelete="CASCADE"))
    rental_id: Mapped[Optional[str]] = mapped_column(ForeignKey("rentals.id"), nullable=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id"))
    customer_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    rental_number: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    amount_paise: Mapped[int] = mapped_column(BigInteger)
    payment_type: Mapped[str] = mapped_column(String(30))
    payment_method: Mapped[str] = mapped_column(String(30))
    reference_number: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    paid_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class MaintenanceRecord(Base):
    __tablename__ = "maintenance_records"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    shop_id: Mapped[str] = mapped_column(ForeignKey("shops.id", ondelete="CASCADE"))
    machine_id: Mapped[str] = mapped_column(ForeignKey("machines.id", ondelete="CASCADE"))
    machine_name: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    machine_asset_code: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    service_date: Mapped[str] = mapped_column(String(20))
    repair_description: Mapped[str] = mapped_column(Text)
    technician_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    spare_parts_used: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    repair_cost_paise: Mapped[int] = mapped_column(BigInteger, default=0)
    next_service_date: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    downtime_days: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(30), default="pending")


class RentalPricingRule(Base):
    __tablename__ = "rental_pricing_rules"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    shop_id: Mapped[str] = mapped_column(ForeignKey("shops.id", ondelete="CASCADE"), unique=True)
    billing_mode: Mapped[str] = mapped_column(String(20), default="24_hour")
    half_day_hours: Mapped[int] = mapped_column(Integer, default=4)
    full_day_hours: Mapped[int] = mapped_column(Integer, default=24)
    grace_period_minutes: Mapped[int] = mapped_column(Integer, default=30)
    overtime_rate_percent: Mapped[int] = mapped_column(Integer, default=15)
    late_fee_per_day_paise: Mapped[int] = mapped_column(Integer, default=10000)
    minimum_rental_paise: Mapped[int] = mapped_column(Integer, default=10000)
    weekly_discount_percent: Mapped[int] = mapped_column(Integer, default=10)
    rounding_mode: Mapped[str] = mapped_column(String(20), default="nearest_10")
    allow_combined_overtime_and_late_fee: Mapped[bool] = mapped_column(Boolean, default=False)


class ApplicationSetting(Base):
    __tablename__ = "application_settings"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    shop_id: Mapped[str] = mapped_column(ForeignKey("shops.id", ondelete="CASCADE"), unique=True)
    ai_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    ai_provider: Mapped[str] = mapped_column(String(30), default="gemini")
    ai_model: Mapped[str] = mapped_column(String(80), default="gemini-2.0-flash")
    voice_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    default_language: Mapped[str] = mapped_column(String(20), default="en")
    simplified_mode_default: Mapped[bool] = mapped_column(Boolean, default=False)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    shop_id: Mapped[str] = mapped_column(ForeignKey("shops.id", ondelete="CASCADE"))
    user_id: Mapped[str] = mapped_column(String(64))
    user_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    action: Mapped[str] = mapped_column(String(60))
    entity_type: Mapped[str] = mapped_column(String(60))
    entity_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    details: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
