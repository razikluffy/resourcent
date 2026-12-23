# Setup Guide — ToolMate AI

## 1. Local Demo Mode (No External Credentials Needed)
```bash
npm install
npm run dev
```
The app automatically runs in **Local Demo Mode** when `NEXT_PUBLIC_SUPABASE_URL` is not set.

## 2. Connecting Real Supabase PostgreSQL & Auth
1. Create a free project at [supabase.com](https://supabase.com).
2. Run the SQL migrations in order inside the Supabase SQL Editor:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_policies.sql`
   - `supabase/migrations/003_rpc_functions.sql`
   - (Optional) `supabase/seed.sql` for sample categories and shop setup.
3. Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`

## 3. Enabling AI Providers (Optional)
- Add `GEMINI_API_KEY` (Google AI Studio free tier) and/or `GROQ_API_KEY` (Groq free tier) to `.env.local`.
- Without API keys, ToolMate AI automatically uses the built-in deterministic English/Tamil/Tanglish rule-based engine.
