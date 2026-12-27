# PawMart API — Persistent Server (Render)

Target: `https://api.pawmartpet.shop` — Node/Express on Render. Reuses
`server/dispatch.js` + `server/lib/` unchanged; the Vercel `api/` functions
remain in place as rollback until cutover is verified.

## Render service

- **Type:** Web Service (paid Starter — 0.5 CPU / 512 MB, ~$7/mo, always-on)
- **Root directory:** `server`
- **Build:** `npm install`
- **Start:** `npm start` (`node src/index.js`)
- **Health check path:** `/health`
- **Auto-deploy:** on push to `main`

Or use `render.yaml` (infrastructure-as-code) at repo root.

## Environment variables (Render dashboard)

| Var | Required | Source |
|---|---|---|
| `SUPABASE_URL` | yes | Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Supabase → Settings → API (service_role, secret) |
| `SUPABASE_PROJECT_REF` | yes | project ref (JWKS issuer check) |
| `APP_BASE_URL` | yes | `https://www.pawmartpet.shop` (CORS allowlist) |
| `FRONTEND_ORIGIN` | optional | extra allowed origin |
| `SECRETS_ENCRYPTION_KEY` | recommended | same value as Vercel — dashboard-saved credentials |
| `ENVIRONMENT` | yes | `production` |
| `RESEND_API_KEY`, `RESEND_FROM_*` | optional | email (or stored in `app_secrets`) |
| `BACHS_*`, `BACHS_LIVE_*` | optional | payments (or `app_secrets`) |
| `CLOUDINARY_*` | optional | media signing (or `app_secrets`) |
| `AI_*` | optional | AI provider (or `app_secrets`) |

`PORT` is provided by Render automatically.

## Scheduled jobs

`src/jobs/index.js` runs `expireReservations` every 15 min, guarded by a
Postgres advisory lock (`rpc_try_job_lock` — **migration `0014_job_advisory_lock.sql`
must be applied** to the Supabase project before deploy; without it the job
still runs, idempotent, but without the distributed lock).

## Endpoints

- `POST /api/:name` — all ops (same dispatch table as serverless)
- `POST /webhooks/bachs` — raw-body HMAC webhook (repoint in Bachs dashboard at cutover)
- `GET /health` — liveness

## Cutover checklist (do NOT execute without approval)

1. Apply migration `0014_job_advisory_lock.sql`.
2. Deploy Render service; verify `/health` + `POST /api/whoami` with a real session.
3. Add CNAME `api.pawmartpet.shop` → Render hostname; TLS auto-issues.
4. Point a Vercel **preview** deployment at it via `VITE_API_BASE_URL` and run e2e.
5. Set `VITE_API_BASE_URL=https://api.pawmartpet.shop` in Vercel production env, redeploy.
6. Repoint Bachs webhook URL to `https://api.pawmartpet.shop/webhooks/bachs`.
7. Keep Vercel `api/` functions for 30 days; rollback = clear `VITE_API_BASE_URL` + redeploy.
