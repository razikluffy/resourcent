# Deployment Guide — ToolMate AI

## Free-Tier Deployment (Vercel + Supabase)
1. Push this repository to GitHub.
2. Import the project in [Vercel](https://vercel.com) (`vercel.json` is preconfigured).
3. Add all environment variables from `.env.example` in Vercel Project Settings.
4. Deploy. Users can install the app on Android Chrome ("Add to Home Screen") and iOS Safari ("Share -> Add to Home Screen") via the PWA manifest.

## Commercial / High-Volume Alternative Hosting
If shop usage exceeds Vercel Hobby or Supabase Free Tier limits (500MB DB, 1GB Storage):
- **Database**: Upgrade to Supabase Pro or host PostgreSQL on Railway / Render / Neon.
- **App Hosting**: Deploy Next.js as a Node.js container on Railway, Fly.io, DigitalOcean App Platform, or a VPS with Docker + Caddy/Nginx.
