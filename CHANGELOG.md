# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased] — Phase 0

### Added
- Repository audit and Phase 0 documentation baseline:
  README, ARCHITECTURE, DATABASE, API, AUTHENTICATION, PAYMENTS,
  MEDICAL_RECORDS, SECURITY, DEPLOYMENT, PROGRESS.
- `docs/DESIGN.md` — Frisk interface analysis + PawMart brand tokens.
- `docs/ROADMAP.md` — eight-phase plan with acceptance criteria.
- `docs/CREDENTIALS.md` — required third-party credentials checklist.
- `.gitignore`, `.env.example`.

### Added — Phase 1
- Vite + React 18 + TypeScript + Tailwind storefront (PawMart tokens, Fraunces/Inter).
- Frisk-structured homepage: announcement bar, header, nav, promo strip,
  hero + dual promos, trust row, categories, featured/bestseller/offer rails,
  breed discovery, vet-trust, demo testimonials, newsletter, footer.
- Routes: /, /shop, /dogs, /cats, /breeds, /breeds/:slug, /offers,
  /animal/:id, /wishlist, /cart, /checkout, /login, /register,
  /forgot-password, /reset-password, /verify-email, /account, /orders,
  /about, /contact.
- Working search, filters, sorting, wishlist, cart, save-for-later
  (localStorage), checkout validation with POD commitment-fee display.
- 20 licensed breed photos (Dog CEO API, TheCatAPI) in `public/images`.

### Added — Phase 2
- Supabase schema migrations: 36 tables, enums, `animal_listings` view,
  `handle_new_user` trigger (`supabase/migrations/20261220000100_schema.sql`).
- Database functions: `has_role`/`is_staff`/`audit`, `reserve_animal`,
  `release_reservation`, `expire_reservations`, `create_order` (atomic,
  DB-side pricing, single-sale guarantees), `verify_medical_document`.
- RLS policies on every table; private `medical-docs` bucket with
  signed-URL access model; 5 storage buckets configured.
- Edge functions: `reservation-sweep`, `medical-sign-url`.
- `supabase/config.toml`, `supabase/seed.sql` (DEMO-* records only).
- Frontend service layer (`services/catalogue`, `hooks/useCatalogue`,
  TanStack Query) — live Supabase when `VITE_SUPABASE_*` set, explicit
  demo fallback otherwise; loading/error states; `Demo catalogue` badge.
- `docs/SUPABASE_SETUP.md` — full setup + testing checklist.

### Changed — Phase 2 (replaced): Supabase → Firebase migration
- **Backend platform changed to Firebase (`animal-global`)** per owner decision;
  all Supabase code, migrations and the supabase-js dependency removed.
- Firebase web app `pawmart-web` registered; `src/lib/firebase/` init modules;
  `VITE_FIREBASE_*` env config (`.env.local` holds real web config, gitignored).
- Firestore document schema (`docs/FIRESTORE_SCHEMA.md`): integer-cent money,
  animal/user/order subcollections, 9 composite indexes.
- `firestore.rules` + `storage.rules` — deny-by-default, custom-claim roles,
  private `medical-docs`, owner-scoped user data.
- Cloud Functions v2 (`functions/`): reserveAnimal, releaseReservation,
  expireReservations (scheduled), createOrder, cancelOrder,
  verifyMedicalRecord, generateMedicalDocumentAccess, calculateDiscount,
  assignStaffRole — all auth/role checked, audited, transactional.
- `scripts/seed-firestore.mjs` (DEMO-* data, emulator or service-account).
- Docs rewritten for Firebase; new `docs/FIREBASE_SETUP|FIRESTORE_SCHEMA|
  FIREBASE_SECURITY|FIREBASE_FUNCTIONS|FIREBASE_STORAGE`.
- Pending owner action: enable Firestore API + create DB; confirm Blaze plan;
  Java 17+ needed for emulator suite.

### Added — Phase 3: Firebase authentication & customer accounts
- Email/password auth: registration (first/last name, confirm password, ToS),
  login with remember-me persistence, forgot/reset password, resend
  verification, logout.
- Google OAuth via `GoogleAuthProvider` popup + redirect fallback; Facebook,
  Apple and phone/OTP removed entirely from the UI and docs.
- `AuthContext` (`onAuthStateChanged`, profile sync, `needsVerification` for
  password users only, `suspended` state); `ProtectedRoute` preserving the
  intended destination.
- `users/{uid}` profile auto-created on first sign-in (role `customer`,
  status `active` — enforced by rules); addresses subcollection CRUD;
  account dashboard wired to the real user (profile edit, addresses, own
  orders, security tab, sign-out).
- Firestore rules hardened: profile self-create constrained to
  `customer`/`active`; `role`/`accountStatus`/`email`/`createdAt` immutable to
  the owner; customers can list only their own orders/deliveries.
- Deployed to `animal-global`: firestore rules + indexes; live DEMO-*
  catalogue seeded via `scripts/seed-firestore-cli.mjs` (CLI OAuth token).
- Pending: Storage setup in Console (blocks `storage.rules` deploy), Blaze
  plan (blocks functions deploy), Java for emulator tests.

### Added — Phase 4: core ecommerce
- Cloud cart/wishlist/saved-for-later persisted to `users/{uid}/cart|wishlist|saved`
  on sign-in (guest selections merged into cloud).
- `src/data/countries.ts` — US/UK/EU destinations with dynamic state/region
  selectors (50 US states + DC, UK nations, free-text for EU).
- `src/lib/pricing.ts` — delivery fees + POD split as pure functions; delivery
  fees and POD percentage read from `businessSettings` (`deliveryFees`,
  `podCommitmentPct` — both seeded live).
- Checkout: full customer/delivery form, coupon field calling
  `calculateDiscount`, real `createOrder` submission with idempotency key,
  order-code confirmation; clear error when functions aren't deployed yet.
- `createOrder` function: delivery fees from `businessSettings`, coupon
  validated inside the order transaction, `deliveryAddress` snapshot stored.
- Orders page: expandable order cards with item snapshots, payment method,
  POD split, status history access — rules updated so customers read their
  own order items/statusHistory (deployed).
- Route-level code splitting (lazy pages); main bundle 1.14→1.08 MB with
  per-page chunks.
- Still blocked (unchanged): Firebase Storage setup in Console; Blaze plan
  for functions deploy; Java for emulator tests.

## Phase 4.1 — Zero-cost backend alternative & 20+ demo animals

### Added
- `api/` — Cloudflare Worker (`pawmart-api`) implementing all Phase 4 trusted
  operations without Firebase Blaze: `reserveAnimal`, `releaseReservation`,
  `createOrder` (atomic Firestore REST transactions, coupon + delivery-fee +
  POD validation, idempotency), `cancelOrder`, `calculateDiscount`,
  `verifyMedicalRecord`, `generateMedicalDocumentAccess` (503 until private
  storage), `assignStaffRole`, and `expireReservations` via Cron Trigger.
- `api/src/jwt.js` — Firebase ID-token verification via Google JWKS +
  WebCrypto; service-account OAuth JWT for Firestore REST.
- `src/services/api.ts` — typed Worker client; `orders.ts` now routes
  callable-equivalent operations through it; `firebase/functions.ts` helper removed.
- 21 local demo animals (11 dogs, 10 cats) + live Firestore seeded to 10 dogs /
  10 cats `DEMO-*`; new breeds Russian Blue & Abyssinian with licensed images.
- `docs/ENVIRONMENT_VARIABLES.md`, `docs/BACKEND_API.md`, `docs/IMAGE_MANIFEST.md`.
- `api/src/validate.test.mjs` — 8 new tests (33 total).

### Changed
- `.env.example` — full frontend/backend variable template.
- `scripts/seed-firestore-cli.mjs` — expanded records + `--cleanup` mode.

### Notes
- Worker is code-complete and syntax-validated but **not yet deployed**
  (owner must run `wrangler login` + secrets + deploy — see docs/BACKEND_API.md).

## Phase 5 — Bachs payment gateway integration

### Added
- `api/src/bachs.js` — Bachs REST client (checkout sessions, session retrieval,
  refunds) + `X-Bachs-Signature-V2`/`X-Bachs-Signature` HMAC-SHA256 verifier
  (300 s tolerance, any-`v1` rotation support), cents↔decimal conversion.
- `api/src/payments.js` — `initializePayment` (per-order idempotent hosted
  checkout, server-computed amount: total or POD commitment), `verifyPayment`
  (return-URL server-side verification + atomic fulfilment), `getPaymentStatus`,
  `bachsWebhook` (public, signature-verified, `webhookEvents` dedupe;
  `collection.succeeded`/`checkout.completed`/`collection.failed`/`refund.paid`),
  `refundPayment` (financeManager/superAdmin → `POST /v1/refunds`).
- `transactions` Firestore collection (integer cents, reference, checkoutId,
  chargeId, statuses pending→processing→successful/failed/refunded); rules
  deployed — owner `get`, staff `list`, writes backend-only.
- `src/services/payments.ts`, `src/pages/PaymentReturn.tsx` (`/payment/return`),
  checkout → hosted Bachs redirect, "Pay now / retry" on Orders page.

### Changed
- `.env.example`, `docs/ENVIRONMENT_VARIABLES.md` — `BACHS_API_KEY`,
  `BACHS_WEBHOOK_SECRET`, `BACHS_BASE_URL`.
- `docs/BACKEND_API.md`, `PAYMENTS.md` — payment endpoint reference + status.

### Notes
- Code-complete and unit-tested; **not deployed**, no live/sandbox transaction
  verified — requires worker deploy + Bachs sandbox keys (owner).

## Phase 6 — Admin dashboard & complete animal management

### Added
- `/admin` section (lazy): role-gated sidebar + 14 sections — Overview (live
  Firestore counts + revenue), Animals (search/filter, publish/featured toggles,
  guarded delete), full Animal form + image manager (library picker from 22
  licensed bundled images, optional Cloudinary upload), Breeds, Categories,
  Medical Records (create pending_review; verify/reject via Worker, role-gated),
  Customers (+ order history), Orders (items, POD split, status transitions via
  `adminUpdateOrderStatus`), Payments (transactions + refund via Bachs),
  Deliveries (via `adminSaveDelivery`), Promotions, Reviews moderation,
  Business Settings, Staff role assignment, Activity logs.
- `api/src/admin.js` — `adminUpdateOrderStatus` (forward-only transitions,
  cancels release reservations), `adminSaveDelivery`.
- `src/services/admin.ts`, `src/services/images.ts`,
  `src/data/imageInventory.ts` (22-file licensed inventory),
  `src/contexts/AuthContext.tsx` staff claims (`hasRole`, `isStaff`).
- `scripts/grant-admin.mjs` (OAuth claim grant — no Blaze needed),
  `scripts/reconcile-demo.mjs` (catalogue/image reconciliation report).
- `veterinaryProviders` rules; staff claim plumbing.

### Fixed
- Local demo cats were created by the dog factory → wrong `category`; now
  derived from ID prefix (`-C-` → cat).
- Admin code reconciled to live schema field names (`categorySlug`, `size`,
  `primaryImage`, `primary` on image subdocs).

### Notes
- Admin UI uses claim-gated direct Firestore (staff reads, admin writes);
  orders/deliveries/roles/refunds still go through the Worker.
- 47/47 tests pass; rules deployed. Cloudinary upload needs owner env vars;
  private medical-doc storage still blocked (no free private store verified).
