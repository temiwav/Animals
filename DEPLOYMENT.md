# PawMart — Deployment

Architecture: React frontend (any static host) + **Cloudflare Worker** API
(`api/`) + Firebase Auth + Firestore. No Blaze/Functions required.

## Targets

- **Frontend**: static host of choice. `vite build` → `dist/`. Firebase Hosting
  (`firebase deploy --only hosting`, SPA rewrite already in `firebase.json`) or
  Cloudflare Pages/Vercel/Netlify all work.
- **Backend**: `cd api && wrangler deploy` → `pawmart-api` Worker.
- **Firestore**: `firebase deploy --only firestore:rules,firestore:indexes`
  (already deployed — re-run when `firestore.rules`/`firestore.indexes.json` change).
- **Cron**: reservation expiry runs automatically via `[triggers].crons` — no
  extra setup needed after `wrangler deploy`.

## Owner deployment runbook (exact order)

```bash
# 0. One-time: authenticate CLIs
firebase login
cd api && wrangler login

# 1. Secrets — run each separately, paste when prompted (never in files/Git)
cd api
wrangler secret put FIREBASE_CLIENT_EMAIL   # service-account JSON client_email
wrangler secret put FIREBASE_PRIVATE_KEY    # private_key — paste verbatim WITH \n escapes
wrangler secret put BACHS_API_KEY           # sk_sandbox_... first; sk_live_... later
wrangler secret put BACHS_WEBHOOK_SECRET
wrangler secret put BACHS_BASE_URL          # https://sandbox-api.bachs.io
wrangler secret put CLOUDINARY_CLOUD_NAME
wrangler secret put CLOUDINARY_API_KEY
wrangler secret put CLOUDINARY_API_SECRET

# Firebase private key: copy the "private_key" string from the service-account
# JSON exactly as-is including the literal \n sequences — do NOT convert to
# real newlines; the Worker handles the escapes.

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

# 7. First admin (uses your firebase login — trusted OAuth, no extra creds)
node scripts/grant-admin.mjs <your-email> superAdmin
#    → sign OUT and back IN in the app so the new claim reaches the token.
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
- Rules/indexes: `git checkout <prev> -- firestore.* && firebase deploy --only firestore`.

## Never

- Secret values in `wrangler.toml`, `.env*`, Git, reports, or `VITE_*` vars.
- `wrangler deploy` from CI without scoped API tokens.
