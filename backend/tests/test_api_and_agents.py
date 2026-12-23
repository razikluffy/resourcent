from datetime import datetime, timedelta, timezone
import pytest
from httpx import ASGITransport, AsyncClient
from app.main import app
from app.database.seed import seed_demo_data
from app.database.session import AsyncSessionLocal, Base, engine
from app.services.rental_calculator import PricingConfig, calculate_rental_deterministic


@pytest.fixture(autouse=True, scope="module")
async def setup_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as db:
        await seed_demo_data(db)
    yield


@pytest.mark.asyncio
async def test_health_and_dashboard():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.get("/api/v1/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"

        dash = await client.get("/api/v1/dashboard")
        assert dash.status_code == 200
        assert dash.json()["kpis"]["total_machines"] >= 30


@pytest.mark.asyncio
async def test_role_based_authorization():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        staff_res = await client.get("/api/v1/reports/revenue", headers={"X-Demo-Role": "staff"})
        assert staff_res.status_code == 403

        owner_res = await client.get("/api/v1/reports/revenue", headers={"X-Demo-Role": "owner"})
        assert owner_res.status_code == 200


@pytest.mark.asyncio
async def test_duplicate_rental_prevention_and_partial_return():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        machines_res = await client.get("/api/v1/machines?status=available")
        avail = machines_res.json()["machines"]
        m1, m2 = avail[0]["id"], avail[1]["id"]

        now = datetime.now(timezone.utc)
        payload = {
            "customer_id": "c-3",
            "machine_ids": [m1, m2],
            "rental_type": "daily",
            "start_at": now.isoformat(),
            "expected_return_at": (now + timedelta(days=2)).isoformat(),
            "advance_paid_paise": 50000,
            "deposit_held_paise": 100000,
            "payment_method": "cash",
        }
        r1 = await client.post("/api/v1/rentals", json=payload)
        assert r1.status_code == 201
        rental_id = r1.json()["rental"]["id"]

        # Simultaneous / duplicate booking on same machine must fail with 409
        r2 = await client.post("/api/v1/rentals", json=payload)
        assert r2.status_code == 409

        # Partial return with requires_maintenance moves m1 to under_maintenance
        ret = await client.post(
            f"/api/v1/rentals/{rental_id}/return",
            json={
                "machine_ids": [m1],
                "return_condition": "requires_maintenance",
                "damage_charges_paise": 10000,
                "payment_collected_paise": 20000,
                "payment_method": "upi",
            },
        )
        assert ret.status_code == 200
        assert ret.json()["rental"]["status"] == "partial_return"


@pytest.mark.asyncio
async def test_langgraph_ai_confirmation_and_tamil_tanglish():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Tanglish write command must return confirmation draft, not mutate DB immediately
        chat1 = await client.post(
            "/api/v1/assistant/chat",
            json={"message": "Pudhusa 5 Bosch drill machine add pannu, daily rent 300 rupees", "language": "tanglish"},
        )
        assert chat1.status_code == 200
        body1 = chat1.json()
        assert body1["confirmation"]["action_type"] == "add_machines"
        assert body1["confirmation"]["payload"]["quantity"] == 5

        # Tamil financial query
        chat2 = await client.post(
            "/api/v1/assistant/chat",
            json={"message": "இன்று எவ்வளவு வாடகை பணம் வந்தது?", "language": "ta"},
        )
        assert chat2.status_code == 200
        assert "₹" in chat2.json()["reply"]


def test_deterministic_calculator_separates_deposit_and_prevents_double_charge():
    start = datetime(2026, 12, 1, 9, 0, tzinfo=timezone.utc)
    exp = datetime(2026, 12, 4, 9, 0, tzinfo=timezone.utc)
    res = calculate_rental_deterministic(
        rental_type="daily",
        start_at=start,
        expected_return_at=exp,
        rate_paise=50000,
        daily_rate_paise=50000,
        config=PricingConfig(rounding_mode="none"),
        advance_paid_paise=50000,
        deposit_held_paise=100000,
    )
    assert res["total_rental_paise"] == 150000
    assert res["outstanding_rental_paise"] == 100000
    assert res["deposit_refund_paise"] == 100000
