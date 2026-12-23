from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1 import assistant, auth, customers, machines, maintenance, payments, rentals, reports
from app.core.config import settings
from app.database.seed import seed_demo_data
from app.database.session import AsyncSessionLocal, Base, engine


@asynccontextmanager
async def lifespan(_app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as db:
        await seed_demo_data(db)
    yield


app = FastAPI(
    title="ToolMate AI API",
    version="1.0.0",
    description="Decoupled FastAPI backend for ToolMate AI Power Tools Rental & Inventory Management",
    lifespan=lifespan,
)

allowed_origins = [
    origin.strip()
    for origin in settings.FRONTEND_URL.split(",")
    if origin.strip()
] or ["http://localhost:3000"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/v1/health", tags=["Health"])
async def health_check():
    return {
        "status": "ok",
        "service": "toolmate-fastapi",
        "environment": settings.ENVIRONMENT,
        "supabase_auth_enabled": bool(settings.SUPABASE_URL),
    }


app.include_router(auth.router, prefix="/api/v1")
app.include_router(reports.router, prefix="/api/v1")
app.include_router(machines.router, prefix="/api/v1")
app.include_router(customers.router, prefix="/api/v1")
app.include_router(rentals.router, prefix="/api/v1")
app.include_router(payments.router, prefix="/api/v1")
app.include_router(maintenance.router, prefix="/api/v1")
app.include_router(assistant.router, prefix="/api/v1")
