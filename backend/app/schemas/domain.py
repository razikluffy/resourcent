from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field


class MachineCreate(BaseModel):
    category_id: str
    name_en: str = Field(min_length=2, max_length=160)
    name_ta: str = ""
    brand: str = Field(min_length=1, max_length=80)
    model_number: Optional[str] = None
    serial_number: Optional[str] = None
    purchase_date: Optional[str] = None
    purchase_price_rupees: float = Field(ge=0, default=0)
    hourly_rate_rupees: float = Field(ge=0, default=0)
    half_day_rate_rupees: float = Field(ge=0, default=0)
    daily_rate_rupees: float = Field(ge=0)
    weekly_rate_rupees: float = Field(ge=0, default=0)
    security_deposit_rupees: float = Field(ge=0, default=0)
    storage_location: Optional[str] = "Main Rack"
    accessories: list[str] = Field(default_factory=list)
    physical_condition: str = "Good"
    notes: Optional[str] = None
    quantity: int = Field(ge=1, le=100, default=1)


class MachineUpdate(BaseModel):
    name_en: Optional[str] = None
    name_ta: Optional[str] = None
    daily_rate_rupees: Optional[float] = Field(default=None, ge=0)
    security_deposit_rupees: Optional[float] = Field(default=None, ge=0)
    status: Optional[Literal["available", "rented", "under_maintenance", "damaged", "lost", "retired"]] = None
    storage_location: Optional[str] = None
    physical_condition: Optional[str] = None
    notes: Optional[str] = None


class CustomerCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=8, max_length=18)
    alternate_phone: Optional[str] = None
    address: Optional[str] = None
    village_or_city: Optional[str] = None
    company_name: Optional[str] = None
    notes: Optional[str] = None


class RentalCalculateRequest(BaseModel):
    rental_type: Literal["hourly", "half_day", "daily", "weekly", "custom"]
    start_at: datetime
    expected_return_at: datetime
    actual_return_at: Optional[datetime] = None
    rate_paise: int = Field(ge=0)
    daily_rate_paise: int = Field(ge=0)
    quantity: int = Field(ge=1, default=1)
    transport_charges_paise: int = Field(ge=0, default=0)
    damage_charges_paise: int = Field(ge=0, default=0)
    manual_discount_paise: int = Field(ge=0, default=0)
    advance_paid_paise: int = Field(ge=0, default=0)
    additional_payments_paise: int = Field(ge=0, default=0)
    deposit_held_paise: int = Field(ge=0, default=0)
    deposit_deducted_paise: int = Field(ge=0, default=0)


class RentalCreateRequest(BaseModel):
    customer_id: str
    machine_ids: list[str] = Field(min_length=1)
    rental_type: Literal["hourly", "half_day", "daily", "weekly", "custom"] = "daily"
    start_at: datetime
    expected_return_at: datetime
    advance_paid_paise: int = Field(ge=0, default=0)
    deposit_held_paise: int = Field(ge=0, default=0)
    discount_paise: int = Field(ge=0, default=0)
    transport_charges_paise: int = Field(ge=0, default=0)
    payment_method: Literal["cash", "upi", "bank_transfer", "credit"] = "cash"
    accessories_issued: list[str] = Field(default_factory=list)
    issue_condition: str = "good"
    notes: Optional[str] = None


class RentalReturnRequest(BaseModel):
    machine_ids: list[str] = Field(min_length=1)
    return_condition: Literal[
        "good", "minor_damage", "major_damage", "accessories_missing", "requires_maintenance"
    ] = "good"
    damage_charges_paise: int = Field(ge=0, default=0)
    damage_notes: Optional[str] = None
    payment_collected_paise: int = Field(ge=0, default=0)
    payment_method: Literal["cash", "upi", "bank_transfer", "credit"] = "cash"
    deposit_deducted_paise: int = Field(ge=0, default=0)
    deposit_refunded_paise: int = Field(ge=0, default=0)
    actual_return_at: Optional[datetime] = None


class RentalExtendRequest(BaseModel):
    new_expected_return_at: datetime


class PaymentCreateRequest(BaseModel):
    customer_id: str
    rental_id: Optional[str] = None
    amount_paise: int = Field(gt=0)
    payment_type: Literal[
        "advance", "rental_settlement", "partial", "late_fee", "damage_fee", "credit_settlement"
    ] = "credit_settlement"
    payment_method: Literal["cash", "upi", "bank_transfer", "credit"] = "cash"
    reference_number: Optional[str] = None
    notes: Optional[str] = None


class MaintenanceCreateRequest(BaseModel):
    machine_id: str
    service_date: Optional[str] = None
    repair_description: str
    technician_name: Optional[str] = "In-house"
    spare_parts_used: Optional[str] = None
    repair_cost_rupees: float = Field(ge=0, default=0)
    downtime_days: int = Field(ge=0, default=0)
    status: Literal["pending", "in_progress", "completed"] = "in_progress"


class AssistantChatRequest(BaseModel):
    message: str = Field(min_length=1)
    language: Literal["en", "ta", "tanglish"] = "en"


class AssistantConfirmRequest(BaseModel):
    action_type: Literal["add_machines", "create_rental", "process_return", "record_payment"]
    payload: dict
