from datetime import datetime, timezone
import uuid
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.entities import (
    AuditLog,
    Category,
    Customer,
    Machine,
    MaintenanceRecord,
    Payment,
    Rental,
    RentalItem,
    RentalPricingRule,
)
from app.schemas.domain import (
    CustomerCreate,
    MachineCreate,
    PaymentCreateRequest,
    RentalCreateRequest,
    RentalReturnRequest,
)
from app.services.rental_calculator import PricingConfig, calculate_rental_deterministic


async def log_audit(
    db: AsyncSession,
    shop_id: str,
    user_id: str,
    user_name: str,
    action: str,
    entity_type: str,
    details: str,
    entity_id: str | None = None,
) -> None:
    db.add(
        AuditLog(
            id=f"al-{uuid.uuid4().hex[:12]}",
            shop_id=shop_id,
            user_id=user_id,
            user_name=user_name,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            details=details,
        )
    )


async def get_pricing_config(db: AsyncSession, shop_id: str) -> PricingConfig:
    rule = await db.scalar(select(RentalPricingRule).where(RentalPricingRule.shop_id == shop_id))
    if not rule:
        return PricingConfig()
    return PricingConfig(
        billing_mode=rule.billing_mode,
        half_day_hours=rule.half_day_hours,
        full_day_hours=rule.full_day_hours,
        grace_period_minutes=rule.grace_period_minutes,
        overtime_rate_percent=rule.overtime_rate_percent,
        late_fee_per_day_paise=rule.late_fee_per_day_paise,
        minimum_rental_paise=rule.minimum_rental_paise,
        weekly_discount_percent=rule.weekly_discount_percent,
        rounding_mode=rule.rounding_mode,
        allow_combined_overtime_and_late_fee=rule.allow_combined_overtime_and_late_fee,
    )


async def add_machines_service(
    db: AsyncSession, shop_id: str, user_id: str, user_name: str, data: MachineCreate
) -> list[Machine]:
    category = await db.scalar(
        select(Category).where(Category.id == data.category_id, Category.shop_id == shop_id)
    )
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    existing = (
        await db.scalars(
            select(Machine.asset_code).where(
                Machine.shop_id == shop_id, Machine.asset_code.like(f"{category.code_prefix}-%")
            )
        )
    ).all()

    max_num = 0
    for code in existing:
        try:
            n = int(code.split("-")[-1])
            max_num = max(max_num, n)
        except ValueError:
            pass

    created: list[Machine] = []
    daily_paise = round(data.daily_rate_rupees * 100)
    for i in range(data.quantity):
        mid = f"m-{uuid.uuid4().hex[:10]}"
        asset_code = f"{category.code_prefix}-{max_num + i + 1:03d}"
        machine = Machine(
            id=mid,
            shop_id=shop_id,
            category_id=category.id,
            category_name=category.name_en,
            asset_code=asset_code,
            name_en=data.name_en,
            name_ta=data.name_ta or category.name_ta,
            brand=data.brand,
            model_number=data.model_number,
            serial_number=data.serial_number,
            purchase_date=data.purchase_date,
            purchase_price_paise=round(data.purchase_price_rupees * 100),
            hourly_rate_paise=round(data.hourly_rate_rupees * 100) or daily_paise // 5,
            half_day_rate_paise=round(data.half_day_rate_rupees * 100) or int(daily_paise * 0.6),
            daily_rate_paise=daily_paise,
            weekly_rate_paise=round(data.weekly_rate_rupees * 100) or daily_paise * 6,
            security_deposit_paise=round(data.security_deposit_rupees * 100),
            accessories=data.accessories,
            physical_condition=data.physical_condition,
            storage_location=data.storage_location,
            status="available",
            notes=data.notes,
            qr_code_payload=f'{{"type":"toolmate_machine","id":"{mid}","code":"{asset_code}"}}',
        )
        db.add(machine)
        created.append(machine)

    await log_audit(
        db,
        shop_id,
        user_id,
        user_name,
        "ADD_MACHINES",
        "machine",
        f"Added {len(created)}x {data.name_en} ({', '.join(m.asset_code for m in created)})",
    )
    await db.commit()
    return created


async def create_customer_service(
    db: AsyncSession, shop_id: str, user_id: str, user_name: str, data: CustomerCreate
) -> Customer:
    normalized_phone = data.phone.replace(" ", "")
    existing = await db.scalar(
        select(Customer).where(Customer.shop_id == shop_id, Customer.phone == normalized_phone)
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Customer already exists with mobile {existing.phone} ({existing.full_name})",
        )

    count = len((await db.scalars(select(Customer.id).where(Customer.shop_id == shop_id))).all())
    code = f"CUS-{count + 1:03d}"
    customer = Customer(
        id=f"c-{uuid.uuid4().hex[:10]}",
        shop_id=shop_id,
        customer_code=code,
        full_name=data.full_name,
        phone=normalized_phone,
        alternate_phone=data.alternate_phone,
        address=data.address,
        village_or_city=data.village_or_city,
        company_name=data.company_name,
        notes=data.notes,
    )
    db.add(customer)
    await log_audit(
        db, shop_id, user_id, user_name, "ADD_CUSTOMER", "customer", f"Added {customer.full_name} ({code})", customer.id
    )
    await db.commit()
    return customer


async def create_rental_service(
    db: AsyncSession, shop_id: str, user_id: str, user_name: str, data: RentalCreateRequest
) -> Rental:
    customer = await db.scalar(
        select(Customer).where(Customer.id == data.customer_id, Customer.shop_id == shop_id)
    )
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    unique_machine_ids = list(dict.fromkeys(data.machine_ids))
    machines = (
        await db.scalars(
            select(Machine).where(Machine.id.in_(unique_machine_ids), Machine.shop_id == shop_id)
        )
    ).all()
    if len(machines) != len(unique_machine_ids):
        raise HTTPException(status_code=404, detail="One or more machines not found")

    for m in machines:
        if m.status != "available":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Machine {m.asset_code} is not available (status: {m.status})",
            )

    config = await get_pricing_config(db, shop_id)
    subtotal_paise = 0
    rental_id = f"r-{uuid.uuid4().hex[:10]}"
    items: list[RentalItem] = []

    for m in machines:
        rate = (
            m.hourly_rate_paise
            if data.rental_type == "hourly"
            else m.half_day_rate_paise
            if data.rental_type == "half_day"
            else m.weekly_rate_paise
            if data.rental_type == "weekly"
            else m.daily_rate_paise
        )
        calc = calculate_rental_deterministic(
            rental_type=data.rental_type,
            start_at=data.start_at,
            expected_return_at=data.expected_return_at,
            rate_paise=rate,
            daily_rate_paise=m.daily_rate_paise,
            config=config,
        )
        subtotal_paise += calc["base_rental_paise"] - calc["weekly_discount_paise"]
        items.append(
            RentalItem(
                id=f"ri-{uuid.uuid4().hex[:10]}",
                rental_id=rental_id,
                machine_id=m.id,
                machine_name=m.name_en,
                machine_asset_code=m.asset_code,
                rate_paise=rate,
                deposit_paise=m.security_deposit_paise,
                accessories_issued=data.accessories_issued or m.accessories,
                issue_condition=data.issue_condition,
                status="rented",
            )
        )
        m.status = "rented"

    total_amount = max(0, subtotal_paise + data.transport_charges_paise - data.discount_paise)
    outstanding = max(0, total_amount - data.advance_paid_paise)
    count = len((await db.scalars(select(Rental.id).where(Rental.shop_id == shop_id))).all())
    rental_number = f"RNT-{datetime.now(timezone.utc).year}-{count + 1:05d}"

    rental = Rental(
        id=rental_id,
        shop_id=shop_id,
        customer_id=customer.id,
        customer_name=customer.full_name,
        customer_phone=customer.phone,
        rental_number=rental_number,
        rental_type=data.rental_type,
        start_at=data.start_at,
        expected_return_at=data.expected_return_at,
        status="active",
        subtotal_paise=subtotal_paise,
        transport_charges_paise=data.transport_charges_paise,
        discount_paise=data.discount_paise,
        total_amount_paise=total_amount,
        advance_paid_paise=data.advance_paid_paise,
        amount_paid_paise=data.advance_paid_paise,
        outstanding_paise=outstanding,
        deposit_held_paise=data.deposit_held_paise,
        notes=data.notes,
        items=items,
    )
    db.add(rental)

    if data.advance_paid_paise > 0:
        db.add(
            Payment(
                id=f"p-{uuid.uuid4().hex[:10]}",
                shop_id=shop_id,
                rental_id=rental.id,
                customer_id=customer.id,
                customer_name=customer.full_name,
                rental_number=rental.rental_number,
                amount_paise=data.advance_paid_paise,
                payment_type="advance",
                payment_method=data.payment_method,
            )
        )

    customer.outstanding_balance_paise += outstanding
    customer.total_paid_paise += data.advance_paid_paise

    await log_audit(
        db,
        shop_id,
        user_id,
        user_name,
        "CREATE_RENTAL",
        "rental",
        f"Issued {rental_number} to {customer.full_name}",
        rental.id,
    )
    await db.commit()
    return rental


async def process_return_service(
    db: AsyncSession,
    shop_id: str,
    user_id: str,
    user_name: str,
    rental_id: str,
    data: RentalReturnRequest,
) -> Rental:
    rental = await db.scalar(select(Rental).where(Rental.id == rental_id, Rental.shop_id == shop_id))
    if not rental:
        raise HTTPException(status_code=404, detail="Rental not found")

    return_time = data.actual_return_at or datetime.now(timezone.utc)
    returned_count = 0

    for item in rental.items:
        if item.machine_id in data.machine_ids and item.status == "rented":
            item.status = "returned"
            item.returned_at = return_time
            returned_count += 1

            machine = await db.scalar(select(Machine).where(Machine.id == item.machine_id))
            if machine:
                needs_repair = data.return_condition in ("requires_maintenance", "major_damage")
                machine.status = "under_maintenance" if needs_repair else "available"
                machine.physical_condition = data.return_condition.replace("_", " ")
                if needs_repair:
                    db.add(
                        MaintenanceRecord(
                            id=f"mt-{uuid.uuid4().hex[:10]}",
                            shop_id=shop_id,
                            machine_id=machine.id,
                            machine_name=machine.name_en,
                            machine_asset_code=machine.asset_code,
                            service_date=return_time.strftime("%Y-%m-%d"),
                            repair_description=data.damage_notes or f"Returned: {data.return_condition}",
                            technician_name="Pending Assignment",
                            status="pending",
                        )
                    )

    if returned_count == 0:
        raise HTTPException(status_code=400, detail="No rented machines matched for return")

    all_returned = all(i.status == "returned" for i in rental.items)
    rental.damage_charges_paise += data.damage_charges_paise
    rental.total_amount_paise = max(
        0,
        rental.subtotal_paise
        + rental.overtime_paise
        + rental.late_fee_paise
        + rental.damage_charges_paise
        + rental.transport_charges_paise
        - rental.discount_paise,
    )
    rental.amount_paid_paise += data.payment_collected_paise
    rental.outstanding_paise = max(0, rental.total_amount_paise - rental.amount_paid_paise)
    rental.deposit_deducted_paise += data.deposit_deducted_paise
    rental.deposit_refunded_paise += data.deposit_refunded_paise
    rental.status = "completed" if all_returned else "partial_return"
    if all_returned:
        rental.actual_return_at = return_time

    customer = await db.scalar(select(Customer).where(Customer.id == rental.customer_id))
    if data.payment_collected_paise > 0:
        db.add(
            Payment(
                id=f"p-{uuid.uuid4().hex[:10]}",
                shop_id=shop_id,
                rental_id=rental.id,
                customer_id=rental.customer_id,
                customer_name=rental.customer_name,
                rental_number=rental.rental_number,
                amount_paise=data.payment_collected_paise,
                payment_type="rental_settlement",
                payment_method=data.payment_method,
            )
        )
        if customer:
            customer.total_paid_paise += data.payment_collected_paise

    if customer:
        all_cust_rentals = (
            await db.scalars(select(Rental).where(Rental.customer_id == customer.id))
        ).all()
        customer.outstanding_balance_paise = sum(r.outstanding_paise for r in all_cust_rentals)

    await log_audit(
        db,
        shop_id,
        user_id,
        user_name,
        "PROCESS_RETURN",
        "rental",
        f"Processed return for {rental.rental_number} ({rental.status})",
        rental.id,
    )
    await db.commit()
    return rental


async def record_payment_service(
    db: AsyncSession, shop_id: str, user_id: str, user_name: str, data: PaymentCreateRequest
) -> Payment:
    customer = await db.scalar(
        select(Customer).where(Customer.id == data.customer_id, Customer.shop_id == shop_id)
    )
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    rental_number = None
    if data.rental_id:
        rental = await db.scalar(select(Rental).where(Rental.id == data.rental_id))
        if rental:
            rental_number = rental.rental_number
            rental.amount_paid_paise += data.amount_paise
            rental.outstanding_paise = max(0, rental.total_amount_paise - rental.amount_paid_paise)

    payment = Payment(
        id=f"p-{uuid.uuid4().hex[:10]}",
        shop_id=shop_id,
        rental_id=data.rental_id,
        customer_id=customer.id,
        customer_name=customer.full_name,
        rental_number=rental_number,
        amount_paise=data.amount_paise,
        payment_type=data.payment_type,
        payment_method=data.payment_method,
        reference_number=data.reference_number,
        notes=data.notes,
    )
    db.add(payment)
    customer.total_paid_paise += data.amount_paise
    customer.outstanding_balance_paise = max(0, customer.outstanding_balance_paise - data.amount_paise)

    await log_audit(
        db,
        shop_id,
        user_id,
        user_name,
        "RECORD_PAYMENT",
        "payment",
        f"Recorded ₹{data.amount_paise // 100} from {customer.full_name}",
        payment.id,
    )
    await db.commit()
    return payment
