# PawMart — Progress Tracker

| Phase | Scope | Status | Report |
| --- | --- | --- | --- |
| 0 | Audit, branding, interface spec, architecture, docs | ✅ Complete | docs/ROADMAP.md + this file |
| 1 | Frontend foundation (Frisk-style UI) | ✅ Complete | Customer storefront, demo data, local cart/wishlist |
| 2 | Backend | ✅ Firebase migration | Supabase removed → Firebase. Firestore rules+indexes **deployed**; DEMO-* catalogue seeded live; Storage setup + Blaze for functions pending owner |
| 3 | Auth & customer accounts | ✅ Complete (frontend + rules) | Email/password + Google only; profiles, protected routes, verification & reset flows; live flows await provider confirmation |
| 4 | Catalogue, cart, checkout | ✅ Implemented | Live Firestore catalogue, cloud cart/wishlist sync, checkout (dynamic regions, settings-driven fees, POD split, coupon), real createOrder + idempotency; orders/Storage/functions await Blaze+Console setup |
| 4.1 | Zero-cost backend + 20+ demo animals | ✅ Implemented | Cloudflare Worker API (`api/`) replaces Cloud Functions path (JWT/JWKS auth, Firestore REST transactions, cron expiry); 21 local demo animals + 20 live `DEMO-*` seeded; env template + docs. Worker needs `wrangler deploy` by owner |
| 5 | Bachs payments & finance | ✅ Implemented (not deployed) | Worker endpoints: initializePayment, verifyPayment, getPaymentStatus, webhook (HMAC-verified), refundPayment; transactions collection; hosted-checkout redirect + return page; POD commitment via Bachs. Needs worker deploy + Bachs secrets; no sandbox txn verified yet |
| 6 | Admin & veterinary dashboards | ⬜ | — |
| 6 | Admin & veterinary dashboards | ✅ Implemented | `/admin` role-gated dashboard: live stats, animals/breeds/categories CRUD, image manager (library + Cloudinary opt), medical records + verify workflow, customers, orders (status transitions), payments/refunds, deliveries, promotions, reviews, settings, staff roles, audit logs. Needs staff claim (`scripts/grant-admin.mjs`) + deployed worker for order/delivery writes |
| 7 | QA, security audit, production deploy | ⬜ | — |

## Phase 0 notes

- `Animals` repo existed on GitHub (temiwav/Animals) but was empty; cloned
  and initialised with this documentation baseline.
- No existing application code, migrations, or Supabase config found —
  greenfield build.
- Deliverables: README, ARCHITECTURE, DATABASE, API, AUTHENTICATION, PAYMENTS,
  MEDICAL_RECORDS, SECURITY, DEPLOYMENT, docs/{DESIGN,ROADMAP,CREDENTIALS}.

## Phase 8 (deployment verification � in progress)

- Worker smoke-tested locally via `wrangler dev`: `/health` 200, 404 routing, CORS allowlist enforced, honest 503 without secrets.
- Added `GET /health` liveness probe (reports config completeness, no secrets).
- DEPLOYMENT.md rewritten as exact owner runbook (secrets, deploy, CORS, webhook, admin bootstrap).
- BLOCKED on owner: `wrangler login` + deploy, Worker secrets, Bachs sandbox txn, admin bootstrap, frontend host.
