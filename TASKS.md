# ToolMate AI — Decoupled Development Tasks

- [x] 1. Initialize decoupled `frontend/` (Next.js) and `backend/` (FastAPI) projects
- [x] 2. Establish database connectivity (SQLAlchemy 2.0 async + PostgreSQL/SQLite fallback)
- [x] 3. Implement Supabase JWT authentication & role-based authorization (`owner`, `staff`)
- [x] 4. Create SQLAlchemy models & Alembic migrations
- [x] 5. Develop inventory APIs (`/api/v1/machines`, `/bulk`)
- [x] 6. Develop customer APIs (`/api/v1/customers`)
- [x] 7. Develop deterministic rental calculation engine (`/api/v1/rentals/calculate`)
- [x] 8. Develop rental and return APIs (`/api/v1/rentals`, `/{id}/return`, `/{id}/extend`, `/overdue`)
- [x] 9. Connect Next.js frontend to FastAPI backend via TanStack Query & REST services
- [x] 10. Implement payment tracking (`/api/v1/payments`)
- [x] 11. Implement bilingual support (`next-intl` + `en.json` / `ta.json` / Tanglish)
- [x] 12. Integrate LangGraph AI assistant (`/api/v1/assistant/chat`, `/confirm` with human-in-the-loop)
- [x] 13. Implement voice commands (Web Speech API `ta-IN` / `en-IN` + TTS)
- [x] 14. Implement notifications, maintenance, and reports (`/api/v1/reports/revenue`, `/stock`)
- [x] 15. Test (Pytest + Vitest + Typecheck + Lint + Build) and Docker/Vercel/Render deployment config
