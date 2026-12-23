from datetime import datetime, timedelta, timezone
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.security import DEMO_SHOP_ID
from app.models.entities import (
    ApplicationSetting,
    Category,
    Customer,
    Machine,
    MaintenanceRecord,
    Payment,
    Rental,
    RentalItem,
    RentalPricingRule,
    Role,
    Shop,
    SparePart,
)


def _days_ago(days: int) -> datetime:
    return datetime.now(timezone.utc) - timedelta(days=days)


def _days_ahead(days: int) -> datetime:
    return datetime.now(timezone.utc) + timedelta(days=days)


async def seed_demo_data(db: AsyncSession) -> None:
    existing_shop = await db.scalar(select(Shop).where(Shop.id == DEMO_SHOP_ID))
    if existing_shop:
        return

    db.add_all([
        Role(id="role-owner", name="owner", description="Shop Owner", permissions={"all": True}),
        Role(id="role-staff", name="staff", description="Shop Staff", permissions={"rentals": True}),
    ])

    db.add(
        Shop(
            id=DEMO_SHOP_ID,
            name="Sri Murugan Power Tools & Rentals",
            name_ta="ஸ்ரீ முருகன் பவர் டூல்ஸ் வாடகை நிலையம்",
            owner_name="Senthil Nathan",
            phone="+91 98422 11223",
            alternate_phone="+91 94430 55667",
            address="45, Cross Cut Road, Gandhipuram",
            city="Coimbatore",
            state="Tamil Nadu",
            gst_number="33AABCU9603R1ZM",
            terms_and_conditions="1. Return machines in clean working condition.\n2. Late returns incur daily charges.",
        )
    )
    await db.flush()

    db.add(RentalPricingRule(id="rule-1", shop_id=DEMO_SHOP_ID))
    db.add(ApplicationSetting(id="set-1", shop_id=DEMO_SHOP_ID))

    categories = [
        Category(id="cat-1", shop_id=DEMO_SHOP_ID, name_en="Drilling Machine", name_ta="துளையிடும் இயந்திரம்", code_prefix="DRL"),
        Category(id="cat-2", shop_id=DEMO_SHOP_ID, name_en="Hammer Drill", name_ta="ஹேமர் டிரில்", code_prefix="BHD"),
        Category(id="cat-3", shop_id=DEMO_SHOP_ID, name_en="Demolition Hammer", name_ta="டெமாலிஷன் ஹேமர்", code_prefix="BDH"),
        Category(id="cat-4", shop_id=DEMO_SHOP_ID, name_en="Angle Grinder", name_ta="ஆங்கிள் கிரைண்டர்", code_prefix="AGR"),
        Category(id="cat-5", shop_id=DEMO_SHOP_ID, name_en="Concrete Cutter", name_ta="கான்கிரீட் கட்டர்", code_prefix="CCT"),
        Category(id="cat-6", shop_id=DEMO_SHOP_ID, name_en="Marble Cutter", name_ta="மார்பிள் கட்டர்", code_prefix="MCT"),
        Category(id="cat-7", shop_id=DEMO_SHOP_ID, name_en="Welding Machine", name_ta="வெல்டிங் இயந்திரம்", code_prefix="WLD"),
        Category(id="cat-8", shop_id=DEMO_SHOP_ID, name_en="Generator", name_ta="ஜெனரேட்டர்", code_prefix="GEN"),
    ]
    db.add_all(categories)
    await db.flush()

    def m(idx: int, cid: str, cname: str, code: str, ne: str, nt: str, brand: str, daily: int, dep: int, st: str = "available") -> Machine:
        return Machine(
            id=f"m-{idx}",
            shop_id=DEMO_SHOP_ID,
            category_id=cid,
            category_name=cname,
            asset_code=code,
            name_en=ne,
            name_ta=nt,
            brand=brand,
            daily_rate_paise=daily * 100,
            hourly_rate_paise=(daily * 100) // 5,
            half_day_rate_paise=int(daily * 100 * 0.6),
            weekly_rate_paise=daily * 600,
            security_deposit_paise=dep * 100,
            purchase_price_paise=daily * 2800,
            accessories=["Carrying Case", "Power Cord"],
            storage_location="Rack A1",
            status=st,
            qr_code_payload=f'{{"type":"toolmate_machine","id":"m-{idx}","code":"{code}"}}',
        )

    machines = [
        m(1, "cat-2", "Hammer Drill", "BHD-001", "Bosch Hammer Drill", "போஷ் ஹேமர் டிரில்", "Bosch", 350, 1000, "rented"),
        m(2, "cat-2", "Hammer Drill", "BHD-002", "Bosch Hammer Drill", "போஷ் ஹேமர் டிரில்", "Bosch", 350, 1000, "rented"),
        m(3, "cat-2", "Hammer Drill", "BHD-003", "Bosch Hammer Drill", "போஷ் ஹேமர் டிரில்", "Bosch", 350, 1000, "available"),
        m(4, "cat-2", "Hammer Drill", "BHD-004", "Bosch Hammer Drill", "போஷ் ஹேமர் டிரில்", "Bosch", 350, 1000, "available"),
        m(5, "cat-1", "Drilling Machine", "DRL-001", "Bosch Impact Drill", "போஷ் இம்பாக்ட் டிரில்", "Bosch", 250, 500, "available"),
        m(6, "cat-1", "Drilling Machine", "DRL-002", "Bosch Impact Drill", "போஷ் இம்பாக்ட் டிரில்", "Bosch", 250, 500, "rented"),
        m(7, "cat-1", "Drilling Machine", "DRL-003", "Makita Rotary Drill", "மகிட்டா டிரில்", "Makita", 300, 600, "available"),
        m(8, "cat-1", "Drilling Machine", "DRL-004", "Makita Rotary Drill", "மகிட்டா டிரில்", "Makita", 300, 600, "under_maintenance"),
        m(9, "cat-3", "Demolition Hammer", "BDH-001", "Bosch Demolition Hammer", "போஷ் டெமாலிஷன் ஹேமர்", "Bosch", 600, 2000, "rented"),
        m(10, "cat-3", "Demolition Hammer", "BDH-002", "Bosch Demolition Hammer", "போஷ் டெமாலிஷன் ஹேமர்", "Bosch", 600, 2000, "rented"),
        m(11, "cat-3", "Demolition Hammer", "BDH-003", "DeWalt Breaker Hammer", "டிவால்ட் பிரேக்கர்", "DeWalt", 650, 2000, "available"),
        m(12, "cat-3", "Demolition Hammer", "BDH-004", "Hitachi Demolition Hammer", "ஹிட்டாச்சி பிரேக்கர்", "Hitachi", 700, 2500, "rented"),
        m(13, "cat-4", "Angle Grinder", "AGR-001", "Bosch 4-inch Angle Grinder", "போஷ் ஆங்கிள் கிரைண்டர்", "Bosch", 200, 500, "rented"),
        m(14, "cat-4", "Angle Grinder", "AGR-002", "Bosch 4-inch Angle Grinder", "போஷ் ஆங்கிள் கிரைண்டர்", "Bosch", 200, 500, "available"),
        m(15, "cat-4", "Angle Grinder", "AGR-003", "Makita 7-inch Grinder", "மகிட்டா பெரிய கிரைண்டர்", "Makita", 300, 800, "rented"),
        m(16, "cat-4", "Angle Grinder", "AGR-004", "Bosch 4-inch Angle Grinder", "போஷ் ஆங்கிள் கிரைண்டர்", "Bosch", 200, 500, "under_maintenance"),
        m(17, "cat-5", "Concrete Cutter", "CCT-001", "Husqvarna Concrete Cutter", "கான்கிரீட் கட்டர்", "Husqvarna", 1200, 4000, "rented"),
        m(18, "cat-5", "Concrete Cutter", "CCT-002", "Bosch Concrete Groove Cutter", "வால் சேசர் கட்டர்", "Bosch", 800, 2500, "available"),
        m(19, "cat-6", "Marble Cutter", "MCT-001", "Bosch Marble Cutter", "போஷ் மார்பிள் கட்டர்", "Bosch", 250, 600, "rented"),
        m(20, "cat-6", "Marble Cutter", "MCT-002", "Makita Marble Cutter", "மகிட்டா மார்பிள் கட்டர்", "Makita", 250, 600, "available"),
        m(21, "cat-7", "Welding Machine", "WLD-001", "Arc Inverter Welding 250A", "வெல்டிங் மெஷின் 250A", "Rilon", 450, 1500, "rented"),
        m(22, "cat-7", "Welding Machine", "WLD-002", "Arc Inverter Welding 250A", "வெல்டிங் மெஷின் 250A", "Rilon", 450, 1500, "available"),
        m(23, "cat-8", "Generator", "GEN-001", "Honda 3KVA Silent Generator", "ஹோண்டா ஜெனரேட்டர் 3KVA", "Honda", 1100, 3500, "available"),
        m(24, "cat-8", "Generator", "GEN-002", "Honda 5KVA Generator", "ஹோண்டா ஜெனரேட்டர் 5KVA", "Honda", 1500, 5000, "available"),
        m(25, "cat-1", "Drilling Machine", "DRL-005", "Bosch Impact Drill", "போஷ் இம்பாக்ட் டிரில்", "Bosch", 250, 500, "available"),
        m(26, "cat-2", "Hammer Drill", "BHD-005", "Bosch Hammer Drill", "போஷ் ஹேமர் டிரில்", "Bosch", 350, 1000, "available"),
        m(27, "cat-4", "Angle Grinder", "AGR-005", "Bosch 4-inch Angle Grinder", "போஷ் ஆங்கிள் கிரைண்டர்", "Bosch", 200, 500, "available"),
        m(28, "cat-3", "Demolition Hammer", "BDH-005", "Bosch Demolition Hammer", "போஷ் டெமாலிஷன் ஹேமர்", "Bosch", 600, 2000, "under_maintenance"),
        m(29, "cat-6", "Marble Cutter", "MCT-003", "Bosch Marble Cutter", "போஷ் மார்பிள் கட்டர்", "Bosch", 250, 600, "available"),
        m(30, "cat-7", "Welding Machine", "WLD-003", "Arc Inverter Welding 250A", "வெல்டிங் மெஷின் 250A", "Rilon", 450, 1500, "rented"),
    ]
    db.add_all(machines)
    await db.flush()

    db.add_all([
        SparePart(id="sp-1", shop_id=DEMO_SHOP_ID, sku="SP-CB-01", name_en="Bosch Carbon Brush Set", name_ta="கார்பன் பிரஷ்", category="Spare Part", quantity=3, min_stock_threshold=10, unit="pairs", unit_price_paise=18000),
        SparePart(id="sp-2", shop_id=DEMO_SHOP_ID, sku="SP-GW-04", name_en="4-inch Cutting Wheel", name_ta="4-இன்ச் கட்டிங் பிளேடு", category="Consumable", quantity=45, min_stock_threshold=20, unit="pcs", unit_price_paise=3500),
        SparePart(id="sp-3", shop_id=DEMO_SHOP_ID, sku="SP-DB-12", name_en="SDS Plus 12mm Drill Bit", name_ta="12mm டிரில் பிட்", category="Consumable", quantity=4, min_stock_threshold=8, unit="pcs", unit_price_paise=24000),
    ])

    customers = [
        Customer(id=f"c-{i}", shop_id=DEMO_SHOP_ID, customer_code=f"CUS-{i:03d}", full_name=name, phone=f"98422100{i:02d}", village_or_city=city, outstanding_balance_paise=bal * 100, total_paid_paise=500000)
        for i, (name, city, bal) in enumerate([
            ("Kumar", "Gandhipuram", 850),
            ("Muruganandam", "Peelamedu", 1800),
            ("Suresh Babu", "RS Puram", 0),
            ("Vellaisamy", "Pollachi", 2400),
            ("Prakash Raj", "Thudiyalur", 500),
            ("Arumugam", "Singanallur", 500),
            ("Manikandan", "Kovaipudur", 450),
            ("Selvakumar", "Sulur", 3200),
            ("Balasubramanian", "Saravanampatti", 0),
            ("Dinesh Kumar", "Kinathukadavu", 700),
            ("Ramesh Kannan", "Vadavalli", 0),
            ("Ganesan", "Coimbatore", 900),
            ("Senthil Kumar", "Kalapatti", 0),
            ("Pandiyan", "Ondipudur", 0),
            ("Naveen", "Kuniyamuthur", 1100),
        ], start=1)
    ]
    db.add_all(customers)
    await db.flush()

    # 5 Overdue + 7 Active Rentals
    rental_specs = [
        ("r-1", "c-1", "Kumar", "9842210001", "RNT-2026-00001", -6, -3, "overdue", "m-1", "Bosch Hammer Drill", "BHD-001", 35000, 100000, 135000, 50000, 85000),
        ("r-2", "c-2", "Muruganandam", "9842210002", "RNT-2026-00002", -12, -8, "overdue", "m-9", "Bosch Demolition Hammer", "BDH-001", 60000, 200000, 320000, 140000, 180000),
        ("r-3", "c-4", "Vellaisamy", "9842210004", "RNT-2026-00003", -16, -11, "overdue", "m-17", "Husqvarna Concrete Cutter", "CCT-001", 120000, 400000, 730000, 490000, 240000),
        ("r-4", "c-6", "Arumugam", "9842210006", "RNT-2026-00004", -4, -1, "overdue", "m-13", "Bosch 4-inch Angle Grinder", "AGR-001", 20000, 50000, 70000, 20000, 50000),
        ("r-5", "c-8", "Selvakumar", "9842210008", "RNT-2026-00005", -14, -2, "overdue", "m-12", "Hitachi Demolition Hammer", "BDH-004", 70000, 250000, 776000, 456000, 320000),
        ("r-6", "c-3", "Suresh Babu", "9842210003", "RNT-2026-00006", -2, 0, "active", "m-2", "Bosch Hammer Drill", "BHD-002", 35000, 100000, 70000, 70000, 0),
        ("r-7", "c-5", "Prakash Raj", "9842210005", "RNT-2026-00007", -1, 0, "active", "m-19", "Bosch Marble Cutter", "MCT-001", 25000, 60000, 50000, 0, 50000),
        ("r-8", "c-7", "Manikandan", "9842210007", "RNT-2026-00008", -1, 2, "active", "m-21", "Arc Inverter Welding 250A", "WLD-001", 45000, 150000, 135000, 90000, 45000),
        ("r-9", "c-9", "Balasubramanian", "9842210009", "RNT-2026-00009", -1, 1, "active", "m-6", "Bosch Impact Drill", "DRL-002", 25000, 50000, 50000, 50000, 0),
        ("r-10", "c-10", "Dinesh Kumar", "9842210010", "RNT-2026-00010", 0, 2, "active", "m-10", "Bosch Demolition Hammer", "BDH-002", 60000, 200000, 120000, 50000, 70000),
        ("r-11", "c-12", "Ganesan", "9842210012", "RNT-2026-00011", 0, 2, "active", "m-15", "Makita 7-inch Grinder", "AGR-003", 30000, 80000, 60000, 0, 60000),
        ("r-12", "c-15", "Naveen", "9842210015", "RNT-2026-00012", 0, 3, "active", "m-30", "Arc Inverter Welding 250A", "WLD-003", 45000, 150000, 135000, 25000, 110000),
    ]

    for rid, cid, cname, cphone, rnum, s_off, e_off, st, mid, mname, mcode, rate, dep, tot, paid, out in rental_specs:
        exp_dt = _days_ago(-e_off) if e_off < 0 else _days_ahead(e_off)
        rental = Rental(
            id=rid,
            shop_id=DEMO_SHOP_ID,
            customer_id=cid,
            customer_name=cname,
            customer_phone=cphone,
            rental_number=rnum,
            rental_type="daily",
            start_at=_days_ago(-s_off),
            expected_return_at=exp_dt,
            status=st,
            subtotal_paise=tot,
            total_amount_paise=tot,
            advance_paid_paise=paid,
            amount_paid_paise=paid,
            outstanding_paise=out,
            deposit_held_paise=dep,
            items=[
                RentalItem(
                    id=f"ri-{rid}",
                    rental_id=rid,
                    machine_id=mid,
                    machine_name=mname,
                    machine_asset_code=mcode,
                    rate_paise=rate,
                    deposit_paise=dep,
                    status="rented",
                )
            ],
        )
        db.add(rental)
    await db.flush()

    db.add_all([
        Payment(id="p-1", shop_id=DEMO_SHOP_ID, rental_id="r-10", customer_id="c-10", customer_name="Dinesh Kumar", rental_number="RNT-2026-00010", amount_paise=50000, payment_type="advance", payment_method="upi", paid_at=_days_ago(0)),
        Payment(id="p-2", shop_id=DEMO_SHOP_ID, rental_id="r-12", customer_id="c-15", customer_name="Naveen", rental_number="RNT-2026-00012", amount_paise=25000, payment_type="advance", payment_method="cash", paid_at=_days_ago(0)),
        Payment(id="p-3", shop_id=DEMO_SHOP_ID, rental_id="r-6", customer_id="c-3", customer_name="Suresh Babu", rental_number="RNT-2026-00006", amount_paise=70000, payment_type="advance", payment_method="upi", paid_at=_days_ago(2)),
    ])

    db.add_all([
        MaintenanceRecord(id="mt-1", shop_id=DEMO_SHOP_ID, machine_id="m-8", machine_name="Makita Rotary Drill", machine_asset_code="DRL-004", service_date=_days_ago(2).strftime("%Y-%m-%d"), repair_description="Chuck replacement", technician_name="Velu Service", repair_cost_paise=85000, downtime_days=2, status="in_progress"),
        MaintenanceRecord(id="mt-2", shop_id=DEMO_SHOP_ID, machine_id="m-16", machine_name="Bosch 4-inch Angle Grinder", machine_asset_code="AGR-004", service_date=_days_ago(1).strftime("%Y-%m-%d"), repair_description="Carbon brush replacement", technician_name="In-house", repair_cost_paise=45000, downtime_days=1, status="pending"),
        MaintenanceRecord(id="mt-3", shop_id=DEMO_SHOP_ID, machine_id="m-28", machine_name="Bosch Demolition Hammer", machine_asset_code="BDH-005", service_date=_days_ago(3).strftime("%Y-%m-%d"), repair_description="Piston seal service", technician_name="Bosch Auth", repair_cost_paise=120000, downtime_days=3, status="in_progress"),
    ])

    await db.commit()
