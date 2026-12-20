# PawMart — Eight-Phase Roadmap

## Phase 0 — Foundation (this document set)
Audit, brand spec, Frisk interface spec, architecture, DB design, docs.
**Status: complete.**

## Phase 1 — Frontend foundation
Vite+React+TS scaffold, Tailwind theme tokens, shadcn/ui, routing shell,
announcement bar/header/nav, Frisk-style homepage sections with seeded/mock
catalogue data, responsive layout, animal card components.
*Acceptance*: homepage matches DESIGN.md spec; Lighthouse-friendly; component
tests for cards/filters.

## Phase 2 — Supabase backend
Projects, migrations for full schema, RLS policies, storage buckets,
seed breeds/animals, generated types, inventory reservation RPCs.
*Acceptance*: RLS tests (anon vs owner vs staff); reservation single-sale test.

## Phase 3 — Auth & accounts
Email/password, Google/Facebook/Apple OAuth, phone OTP, verification/reset
(Resend-branded), profile/addresses, wishlist, guest-cart merge, customer
dashboard routes.
*Acceptance*: e2e auth flows; cart merge test.

## Phase 4 — Commerce
Cart/wishlist persistence, filters/sort/search, breed pages, animal detail +
galleries + medical visibility rules, discount engine (server-side),
checkout (addresses, Google Maps autocomplete/geocode, delivery options,
destination compliance), order creation.
*Acceptance*: e2e browse→checkout order; discount unit tests; compliance gating.

## Phase 5 — Payments
Bachs hosted checkout, webhook verification/idempotency, POD commitment fee,
failure/refund flows, transaction ledger, payment emails, reconciliation view.
*Acceptance*: sandbox e2e payment; webhook replay test; POD balance flow.

## Phase 6 — Admin & veterinary
Role-gated dashboard: analytics, inventory CRUD, breeds, media upload,
medical records + verification workflow, orders/delivery management,
discounts/coupons, reviews, customers, staff/roles, settings, audit logs.
*Acceptance*: per-role access tests; medical verification e2e.

## Phase 7 — QA & launch
Full e2e suite, security review/RLS audit, performance, accessibility,
rate-limit/load sanity, domain + Resend verification, production deploy.
*Acceptance*: checklist sign-off; production smoke pass.
