# ToolMate AI — Decoupled Power Tools Rental & Inventory Platform

**ToolMate AI** uses a decoupled **Next.js (App Router)** frontend + **FastAPI (Python)** backend with **LangGraph** AI orchestration and **SQLAlchemy 2.0 + Alembic** database management.

## Architecture
- `frontend/` — Next.js App Router, TypeScript, Tailwind CSS, TanStack Query, Zustand, Recharts, `next-intl`, PWA, Web Speech API (`http://localhost:3000`). Zero business logic in Next.js API routes.
- `backend/` — FastAPI, Uvicorn, SQLAlchemy 2.0 Async, Alembic, Pydantic v2, PyJWT (Supabase JWT verification), LangGraph AI Orchestrator (Gemini / Groq + deterministic rule-based fallback), Pytest (`http://localhost:8000`).
- `docs/` — Architecture, Database, Deployment, Setup, and Testing documentation.
- `docker-compose.yml` — Local multi-service development.

## Running Locally
### 1. Backend (Port 8000)
```bash
cd backend
cp .env.example .env
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```
Open Swagger UI at `http://localhost:8000/docs`.

### 2. Frontend (Port 3000)
```bash
cd frontend
cp .env.example .env.local
npm run dev
```
Open `http://localhost:3000`.
