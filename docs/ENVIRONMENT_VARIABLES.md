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
| `VITE_FIREBASE_API_KEY` | Firebase Web API key | Public | Yes | Firebase Console → Project settings → Your apps → `pawmart-web` |
| `VITE_FIREBASE_AUTH_DOMAIN` | Auth domain | Public | Yes | Same (`animal-global.firebaseapp.com`) |
| `VITE_FIREBASE_PROJECT_ID` | Firestore project | Public | Yes | `animal-global` |
| `VITE_FIREBASE_STORAGE_BUCKET` | Media bucket | Public | When Storage enabled | `animal-global.firebasestorage.app` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | FCM sender | Public | Yes | `627959430172` |
| `VITE_FIREBASE_APP_ID` | Web app id | Public | Yes | `1:627959430172:web:140b83398bea191fbab3d9` |
| `VITE_FIREBASE_MEASUREMENT_ID` | Analytics | Public | Optional | `G-EGF0HNQJ4Z` |
| `VITE_API_BASE_URL` | Trusted API base | Public | Yes (orders/coupons) | Worker URL, e.g. `https://pawmart-api.<account>.workers.dev` |
| `VITE_GOOGLE_MAPS_API_KEY` | Maps autocomplete | Public (restrict by HTTP referrer!) | Optional | Google Cloud Console → Credentials |
| — | Cloudinary | — | — | No frontend vars: uploads are signed by the Worker (see `CLOUDINARY_*` below) |
| `VITE_USE_FIREBASE_EMULATOR` | Emulator flag | Public | No (dev only) | `true`/`false` |

Local dev: copy `.env.example` → `.env.local`. Production: same names in the
frontend host's env settings (e.g. Cloudflare Pages → Settings → Environment
variables, Vercel → Environment Variables, Netlify → Site settings → Env).

## B. Backend variables (Cloudflare Worker)

Set with `wrangler secret put <NAME>` inside `api/` — **never** in `wrangler.toml`,
`.env`, or Git. Non-secret vars live in `api/wrangler.toml [vars]`.

| Variable | Purpose | Public/secret | Required | Where to obtain |
|---|---|---|---|---|
| `FIREBASE_PROJECT_ID` | Firestore + token audience | Public (in `[vars]`) | Yes | `animal-global` |
| `FIREBASE_CLIENT_EMAIL` | Service-account OAuth | Secret | Yes | Google Cloud → IAM → Service Accounts → create key (JSON `client_email`) |
| `FIREBASE_PRIVATE_KEY` | Signs OAuth JWTs | **Secret — highest sensitivity** | Yes | Same JSON key (`private_key`); keep `\n` escapes |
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

## Getting a service-account key (owner steps)

1. Google Cloud Console → IAM & Admin → Service Accounts → Create (`pawmart-api`).
2. Grant **only**: `Cloud Datastore User` + `Firebase Authentication Admin` (or roles needed for custom claims).
3. Keys → Add key → JSON → download locally.
4. `cd api && wrangler secret put FIREBASE_CLIENT_EMAIL` (paste `client_email`)
   and `wrangler secret put FIREBASE_PRIVATE_KEY` (paste `private_key` verbatim
   with `\n` escapes — wrangler stores it encrypted).
5. **Delete the downloaded JSON** — never commit it (`*.json` keys are
   gitignored; verify with `git status`).

## Required for local dev vs production

- **Local:** all `VITE_FIREBASE_*`, `VITE_API_BASE_URL=http://localhost:8787`
  (with `wrangler dev`), `FRONTEND_ORIGIN=http://localhost:5173`.
- **Production:** same names with production values + `FRONTEND_ORIGIN=<prod domain>`.
- Secrets must **never** appear in `VITE_` variables, Git, or the admin UI.
