# PawMart — Environment Variables

Two separate configuration surfaces. **Never mix them.**

- **Frontend (Vite):** `VITE_*` variables are compiled into the browser bundle
  — they are *public*. Put them in `.env.local` (gitignored) locally, or in the
  frontend hosting provider's environment settings.
- **Backend (Cloudflare Worker `pawmart-api`):** private server secrets, set
  via `wrangler secret put <NAME>` (encrypted, never in the bundle or Git).

## A. Frontend variables

| Variable | Purpose | Public/secret | Required | Where to obtain |
|---|---|---|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL | Public | Yes | `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Anon/publishable key | Public (RLS-gated) | Yes | Supabase → Settings → API |
| `VITE_API_BASE_URL` | Trusted API base | Public | Yes (orders/coupons) | Worker URL, e.g. `https://pawmart-api.<account>.workers.dev` |
| `VITE_GOOGLE_MAPS_API_KEY` | Maps autocomplete | Public (restrict by HTTP referrer!) | Optional | Google Cloud Console → Credentials |
| — | Cloudinary | — | — | No frontend vars: uploads are signed by the Worker (see `CLOUDINARY_*` below) |

Local dev: copy `.env.example` → `.env.local`. Production: same names in the
frontend host's env settings (e.g. Cloudflare Pages → Settings → Environment
variables, Vercel → Environment Variables, Netlify → Site settings → Env).

## B. Backend variables (Cloudflare Worker)

Set with `wrangler secret put <NAME>` inside `worker/` — **never** in `wrangler.toml`,
`.env`, or Git. Non-secret vars live in `worker/wrangler.toml [vars]`.

| Variable | Purpose | Public/secret | Required | Where to obtain |
|---|---|---|---|---|
| `SUPABASE_URL` | PostgREST/Auth base URL | Public (in `[vars]`) | Yes | Same as frontend |
| `SUPABASE_SERVICE_ROLE_KEY` | Bypasses RLS — backend only | **Secret — highest sensitivity** | Yes | Supabase → Settings → API → service_role |
| `FRONTEND_ORIGIN` | CORS allowlist (comma-separated) | Config | Yes | `http://localhost:5173` dev; add production domain |
| `ENVIRONMENT` | `production`/`staging` | Config | Yes | Set in `[vars]` |
| `CLOUDINARY_CLOUD_NAME` | Signed uploads + private docs | Public-ish | For image/doc uploads | cloudinary.com console → Dashboard |
| `CLOUDINARY_API_KEY` | Upload signature verification | Config | For uploads | Cloudinary → API keys |
| `CLOUDINARY_API_SECRET` | Signs uploads + private delivery URLs | **Secret** | For uploads | Cloudinary → API keys — `wrangler secret put` only |
| `RESEND_API_KEY` | Transactional email | Secret | Phase 5 | resend.com dashboard |
| `RESEND_FROM_EMAIL` | Verified sender | Config | Phase 5 | Verified Resend domain |
| `RESEND_FROM_NAME` | Sender name | Config | Phase 5 | `PawMart` |
| `BACHS_API_KEY` | Bachs payments (`sk_sandbox_…`/`sk_live_…`) | Secret | Yes for online payment | Bachs Developer portal → API keys |
| `BACHS_WEBHOOK_SECRET` | Webhook HMAC signing secret | Secret | Yes for webhooks | Bachs Developer portal → Webhook endpoints |
| `BACHS_BASE_URL` | `https://sandbox-api.bachs.io` or `https://api.bachs.io` | Config | Optional (defaults to sandbox) | docs.bachs.io |
| `MAPS_SERVER_KEY` | Server geocoding | Secret | Optional | Google Cloud (IP-restricted) |

## Granting staff roles (owner steps)

1. Users sign up in the app (Supabase Auth).
2. `SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/grant-admin-supabase.mjs <email> superAdmin`
3. They sign out/in (or refresh) so `staff_roles` rows are loaded.

## Required for local dev vs production

- **Local:** `VITE_SUPABASE_*` pointing at your Supabase project, `VITE_API_BASE_URL=http://localhost:8787`
  (with `wrangler dev`), `FRONTEND_ORIGIN=http://localhost:5173`.
- **Production:** same names with production values + `FRONTEND_ORIGIN=<prod domain>`.
- Secrets must **never** appear in `VITE_` variables, Git, or the admin UI.

## Deployed URLs (Phase P.1)

- Frontend (Vercel): `https://animals-tfx6.vercel.app`
- Worker (Cloudflare): `https://pawmart-api.pawmart.workers.dev` (`/health` live; cron `*/15 * * * *`)
- `VITE_API_BASE_URL` set in Vercel production env vars.
- `FRONTEND_ORIGIN` / `APP_BASE_URL` set in `worker/wrangler.toml` [vars].
- Pending: `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `BACHS_API_KEY`, `BACHS_WEBHOOK_SECRET`, `CLOUDINARY_*` via `wrangler secret put`.
