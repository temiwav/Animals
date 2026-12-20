# PawMart — Deployment

Architecture: React frontend (any static host) + **Cloudflare Worker** API
(`worker/`) + Supabase Auth + Postgres. No Functions required.

## Targets

- **Frontend**: static host of choice. `vite build` → `dist/` — Cloudflare Pages, Vercel, Netlify.
  Cloudflare Pages/Vercel/Netlify all work.
- **Backend**: `cd worker && wrangler deploy` → `pawmart-api` Worker.
- **Database**: Supabase Postgres — apply `supabase/migrations/*.sql` in the dashboard SQL editor (or `supabase db push`). See `docs/MIGRATION.md`.
- **Cron**: reservation expiry runs automatically via `[triggers].crons` — no
  extra setup needed after `wrangler deploy`.

## Owner deployment runbook (exact order)

```bash
# 0. One-time: authenticate CLIs
cd worker && wrangler login

# 1. Secrets — run each separately, paste when prompted (never in files/Git)
cd worker
wrangler secret put SUPABASE_SERVICE_ROLE_KEY  # Supabase → Settings → API → service_role
wrangler secret put BACHS_API_KEY              # sk_sandbox_... first; sk_live_... later
wrangler secret put BACHS_WEBHOOK_SECRET
wrangler secret put BACHS_BASE_URL             # https://sandbox-api.bachs.io
wrangler secret put CLOUDINARY_CLOUD_NAME
wrangler secret put CLOUDINARY_API_KEY
wrangler secret put CLOUDINARY_API_SECRET

# SUPABASE_URL is non-secret — set it in wrangler.toml [vars]:
SUPABASE_URL = "https://<project-ref>.supabase.co"

# 2. Deploy
wrangler deploy                            # prints https://pawmart-api.<acct>.workers.dev

# 3. CORS — set the real frontend origin in wrangler.toml [vars], redeploy
FRONTEND_ORIGIN = "https://<your-frontend-domain>"

# 4. Verify
curl https://pawmart-api.<acct>.workers.dev/health
# → {"ok":true,...,"configured":true,"bachs":true,"cloudinary":true}

# 5. Frontend env (host dashboard or .env.production)
VITE_API_BASE_URL=https://pawmart-api.<acct>.workers.dev

# 6. Bachs portal → Webhooks → add endpoint
#    https://pawmart-api.<acct>.workers.dev/webhooks/bachs

# 7. First admin (service key via env — never paste it into source/Git)
SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/grant-admin-supabase.mjs <your-email> superAdmin
#    → sign OUT and back IN in the app so staff_roles rows load.
```

## Verification checks after deploy

- `GET /health` → `configured:true` (false = a secret is missing).
- OPTIONS preflight from the real frontend origin returns its own origin;
  unknown origins get the first allowed origin (browser will block).
- Register webhook (step 6) **before** any real checkout — webhooks are the
  fulfilment source of truth.

## Rollback

- Worker: `wrangler rollback` (or redeploy previous commit).
- Frontend host: platform release rollback.
- Database: migrations are forward-only; keep a Supabase backup before changes.

## Never

- Secret values in `wrangler.toml`, `.env*`, Git, reports, or `VITE_*` vars.
- `wrangler deploy` from CI without scoped API tokens.
