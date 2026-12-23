# ToolMate AI — Power Tools Rental & Inventory Management

A mobile-first, bilingual (**English**, **தமிழ்**, **Tanglish**) Power Tools Rental and Inventory Management Progressive Web Application (PWA) built for machinery rental shops in Tamil Nadu, India (`INR ₹`, `Asia/Kolkata`).

---

## Architecture Overview

ToolMate AI uses a **decoupled frontend and backend** architecture:

- **`frontend/`**: Next.js (App Router), TypeScript, Tailwind CSS, TanStack Query, Zustand, Recharts, `next-intl`, PWA, and Web Speech API (`http://localhost:3000`). Contains **zero business logic or Next.js API routes**—all operations communicate with FastAPI via REST.
- **`backend/`**: Python 3.11+, FastAPI, Uvicorn, SQLAlchemy 2.0 (async), Alembic, Pydantic v2, PyJWT (Supabase JWT verification), and **LangGraph** AI orchestration (`http://localhost:8000`).
- **`supabase/`**: PostgreSQL reference migrations (`001_initial_schema.sql`, `002_rls_policies.sql`, `003_rpc_functions.sql`) and seed data.
- **`docs/`**: Detailed guides for setup, database design, AI architecture, testing, and deployment.

---

## Key Features

- **Zero-Training Shop UI**: Large touch targets, responsive down to `320px`, dark mode, and **Simplified Mode** for elderly or non-technical owners.
- **Role-Based Access Control**: `Owner` (full access, financial reports, pricing rules, audit logs, backups) and `Staff` (rentals, returns, customers, inventory, AI assistant).
- **Machine Inventory & QR Tracking**: Independent asset IDs (`BHD-001`, `BHD-002`), bulk stock entry, printable QR labels, mobile camera QR scanning, and spare parts/consumables stock alerts.
- **Deterministic Rental Engine**: Integer-paise (`100 paise = ₹1`) arithmetic supporting hourly, half-day, daily (`24-hour` / `calendar-day`), and weekly billing, grace periods, overtime, late fees (without double-charging), and strict separation of refundable security deposits from rental income.
- **6-Step Rental Wizard & Returns**: Double-booking prevention, partial returns, damage charges, automatic routing of damaged machines to maintenance, and A4 / 80mm thermal PDF receipts.
- **Overdue Tracking & WhatsApp Reminders**: Filter by due today or overdue days (1, 3, 7, 30+) and send free `wa.me` click-to-chat reminders in English or Tamil.
- **LangGraph Bilingual AI & Voice Assistant**: Understands English, Tamil, and Tanglish via Google Gemini / Groq (with deterministic rule-based offline fallback), supports voice input/TTS, and enforces `[Confirm] [Edit] [Cancel]` human-in-the-loop confirmation before any write operation.

---

## Project Structure

```text
z:\Test_Machine\
├── frontend/                  # Next.js App Router PWA (Port 3000)
│   ├── src/
│   │   ├── app/               # Dashboard, Inventory, Rentals, Returns, Overdue, Reports, etc.
│   │   ├── components/        # UI primitives, AppShell, QR modals, ReceiptModal, AI panel
│   │   ├── services/          # FastAPI REST client (apiFetch)
│   │   ├── stores/            # Zustand client state
│   │   ├── lib/               # i18n, permissions, money/date utilities, preview calculator
│   │   └── types/             # TypeScript domain types
│   ├── messages/              # en.json, ta.json
│   └── public/                # PWA manifest.json & sw.js
├── backend/                   # FastAPI + LangGraph API (Port 8000)
│   ├── app/
│   │   ├── api/v1/            # Versioned REST endpoints (/api/v1/*)
│   │   ├── agents/            # LangGraph state, graph, Gemini/Groq adapters, business tools
│   │   ├── core/              # Settings & Supabase JWT / RBAC security
│   │   ├── database/          # Async SQLAlchemy session & demo seeder
│   │   ├── models/            # SQLAlchemy 2.0 ORM models
│   │   ├── schemas/           # Pydantic v2 request/response schemas
│   │   └── services/          # Business services & deterministic rental calculator
│   ├── alembic/               # Database migrations
│   └── tests/                 # Pytest test suite
├── docs/                      # SETUP.md, DATABASE.md, AI_ARCHITECTURE.md, TESTING.md, DEPLOYMENT.md
├── supabase/                  # PostgreSQL SQL migrations & seed
├── docker-compose.yml
└── TASKS.md
```

---

## Running Locally

Both the frontend and backend work out-of-the-box in **Isolated Local Demo Mode** (pre-seeded with 30 machines, 15 customers, active/overdue rentals, and maintenance records) without requiring external Supabase or AI API keys.

### 1. Backend (FastAPI — Port 8000)

**Windows (PowerShell):**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

**macOS / Linux:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

- API Docs (Swagger UI): `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/api/v1/health`

### 2. Frontend (Next.js — Port 3000)

```bash
cd frontend
npm install
cp .env.example .env.local   # On PowerShell: Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000` in your browser.

### 3. Docker Compose (Optional)

```bash
docker compose up --build
```

---

## Running Tests & Quality Checks

**Backend (Pytest):**
```bash
cd backend
.\.venv\Scripts\pytest.exe -v   # macOS/Linux: pytest -v
```

**Frontend (Vitest, TypeScript, ESLint, Production Build):**
```bash
cd frontend
npm test
npm run typecheck
npm run lint
npm run build
```

---

## Documentation

- [API Reference](docs/API.md)
- [Setup Guide](docs/SETUP.md)
- [Database Schema](docs/DATABASE.md)
- [AI Architecture](docs/AI_ARCHITECTURE.md)
- [Testing Guide](docs/TESTING.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
