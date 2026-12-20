# PawMart Backend API — Cloudflare Worker (zero-cost)

Firebase Cloud Functions require the **Blaze (pay-as-you-go)** plan. To keep the
project at $0, trusted server logic runs as a **Cloudflare Worker** (`api/`),
while Firebase Auth + Firestore remain the identity and data layer.

## Options compared

| Provider | Free tier | Commercial use | Cron/schedules | Service-account auth | Card required | Verdict |
|---|---|---|---|---|---|---|
| **Cloudflare Workers** | 100,000 req/day, 10 ms CPU/req | ✅ Yes | ✅ Cron Triggers free | ✅ via WebCrypto JWT | No card for free tier | **Chosen** |
| Firebase Cloud Functions | — | ✅ | ✅ | native | **Blaze required** | Blocked by owner billing |
| Netlify Functions | 125k req/mo | ✅ | Paid add-on for cron | ✅ Node runtime | No card | Viable fallback; no free cron |
| Vercel Serverless | Hobby tier | ❌ **non-commercial only** | Hobby cron limited | ✅ | No card | Rejected — licence |
| Render web service | Free w/ cold starts | ✅ | Paid cron | ✅ | No card | Cold starts hurt checkout |
| Supabase Edge Functions | 500k req/mo | ✅ | Cron via pg_cron free | Deno runtime | No card | Owner discontinued Supabase |

Chosen: **Cloudflare Workers Free** — the only option that combines free cron
(reservation expiry), no card requirement, commercial use, and enough requests.

## Architecture

- Firebase ID tokens verified inside the Worker via Google JWKS + WebCrypto
  (`api/src/jwt.js`) — no `firebase-admin` dependency.
- Firestore access via the REST API with a service-account OAuth2 token minted
  per request (`FIREBASE_CLIENT_EMAIL`/`FIREBASE_PRIVATE_KEY` secrets).
- Atomic order/reservation logic uses `beginTransaction`/`commit` REST
  transactions with automatic conflict retry (`api/src/firestore.js`).
- Cron Trigger every 15 min runs `expireReservations`.
- CORS allowlist via `FRONTEND_ORIGIN`; only POST accepted.

## Endpoints (all require `Authorization: Bearer <Firebase ID token>`)

| Endpoint | Replaces | Notes |
|---|---|---|
| `POST /reserveAnimal` | `reserveAnimal` fn | Transactional single-animal reservation (30-min TTL) |
| `POST /releaseReservation` | `releaseReservation` | Owner or staff only |
| `POST /createOrder` | `createOrder` fn | Atomic: validates animals, prices from DB, coupon, fees, POD split, idempotency |
| `POST /cancelOrder` | `cancelOrder` fn | Restores availability, releases reservations |
| `POST /calculateDiscount` | `calculateDiscount` fn | Coupon preview |
| `POST /verifyMedicalRecord` | `verifyMedicalRecord` fn | vet/admin custom-claim roles |
| `POST /generateMedicalDocumentAccess` | same | Returns 503 until private storage exists |
| `POST /assignStaffRole` | `assignStaffRole` fn | superAdmin only; sets custom claims via Identity Toolkit REST |
| `POST /initializePayment` | — | Creates a Bachs hosted checkout (`pricing` = order total or POD commitment); idempotent per order |
| `POST /verifyPayment` | — | Server-side verification from the success redirect; fulfils order atomically |
| `POST /getPaymentStatus` | — | Customer-facing order payment status |
| `POST /refundPayment` | — | financeManager/superAdmin only → `POST /v1/refunds` |
| `POST /webhooks/bachs` | — | **Public** — HMAC-verified (`X-Bachs-Signature-V2`); dedupes `webhookEvents`; fulfils `collection.succeeded`/`checkout.completed`, records `collection.failed`, `refund.paid` |
| Cron `*/15 * * * *` | `expireReservations` fn | Releases TTL-expired reservations |

## Deploy

```bash
cd api
npm install
npx wrangler login                      # owner's Cloudflare account
npx wrangler secret put FIREBASE_CLIENT_EMAIL
npx wrangler secret put FIREBASE_PRIVATE_KEY
npx wrangler secret put FRONTEND_ORIGIN # e.g. http://localhost:5173 (dev)
npx wrangler dev                        # local → http://localhost:8787
npx wrangler deploy                     # → https://pawmart-api.<acct>.workers.dev
```

Then set `VITE_API_BASE_URL` in `.env.local` / frontend env to the Worker URL.

The `functions/` directory (Firebase Cloud Functions code) remains in the repo
as the Blaze-path implementation; the Worker mirrors its logic. If the owner
later upgrades to Blaze, either backend can be used — do not run both.
