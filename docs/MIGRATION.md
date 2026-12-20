# PawMart — Firebase → Supabase Migration

## Dependency audit (Phase A)

Firebase usage was confined to:

| Area | Files | Replacement |
|---|---|---|
| Auth (login/register/Google/reset) | `src/lib/firebase/*`, `src/services/auth.ts`, `src/contexts/AuthContext.tsx`, `src/pages/Auth.tsx` | Supabase Auth + `staff_roles` table |
| Firestore client queries | `src/services/{catalogue,admin,orderHistory,cartSync,settings,users}.ts`, admin pages | `@supabase/supabase-js` PostgREST + RLS |
| Worker token verify | `api/src/jwt.js` (Google JWKS) | Supabase JWKS (`/auth/v1/.well-known/jwks.json`) |
| Worker DB access | `api/src/firestore.js` (REST + tx) | `api/src/db.js` (PostgREST) + `rpc_*` functions |
| Rules/indexes | `firestore.rules`, `firestore.indexes.json` | `supabase/migrations/0002_rls.sql` |
| Scripts | `grant-admin.mjs`, `seed-firestore*` | `grant-admin-supabase.mjs`, `seed-supabase.mjs`, `firestore-export.mjs` + `supabase-import.mjs` |
| Functions dir | `functions/` (dead Blaze path) | removed |

`firestore.rules`, `firestore.indexes.json`, `firebase.json`, `.firebaserc` are
kept in the repo for rollback/reference only — nothing deploys them anymore.

## Role model (Phase D)

Roles live in `staff_roles (user_id, role)` — same role names as before:
`superAdmin, storeManager, veterinarian, orderManager, financeManager,
deliveryManager, supportAgent`. The frontend reads **only its own** rows (RLS);
writes happen via `rpc_set_staff_roles` (service key) or
`scripts/grant-admin-supabase.mjs`. Custom-claims equivalents: the Worker
fetches roles into the same `{role: true}` claims object after JWT
verification — `requireRole` logic unchanged.

## Schema (Phase B)

`supabase/migrations/0001_schema.sql` — 24 tables: profiles, addresses,
user_lists, staff_roles, animalCategories, breeds, animals, animal_images,
veterinary_providers, medical_records, medical_documents, orders, order_items,
order_status_history, inventory_reservations, transactions, webhook_events,
deliveries, discounts, coupons, business_settings, audit_logs,
newsletter_subscriptions, reviews. App tables use `text` PKs preserving
Firestore doc ids; `profiles`/`staff_roles`/`orders.customerId` reference
`auth.users` (uuid). Money = bigint cents; currency column explicit.

`0002_rls.sql` — `has_role/is_staff/is_admin/purchased_animal` helpers, signup
profile trigger, privileged-field guard trigger, ~30 policies.
`0003_functions.sql` — atomic RPCs: `rpc_reserve_animal`,
`rpc_release_reservation`, `rpc_expire_reservations`, `rpc_create_order`
(server-priced, coupon + POD split + idempotency inside the tx),
`rpc_cancel_order`, `rpc_admin_order_status`, `rpc_fulfill_payment`,
`rpc_validate_coupon`, `rpc_set_staff_roles`.

## Auth migration notes (Phase C/I)

Supabase cannot import Firebase passwords without a supported hash-transfer
process. **Existing customers must re-register or use "forgot password" after
their email is added by the owner** — Firebase accounts do not silently carry
over. `orders.customerId` keeps the old Firebase uid for reference until an
owner re-links.

## Data migration (Phase I)

1. `firebase login`, then `node scripts/firestore-export.mjs` → `firestore-export.json` (counts printed).
2. Apply migrations (see below), then
   `SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/supabase-import.mjs firestore-export.json`
   — idempotent upserts, preserved ids, before/after counts printed.

## Applying migrations (owner)

Supabase dashboard → **SQL Editor**, run in order: `0001_schema.sql`,
`0002_rls.sql`, `0003_functions.sql`, `0004_grants.sql`.

**Live status (verified via anon key):** tables exist → 0001 applied; plain
`create policy` in 0002 will error on already-existing policies (harmless);
`rpc_*` functions return PGRST202 → run **0003** and **0004** now.

Verify with one query in the SQL editor:
```sql
select (select count(*) from pg_policies where schemaname='public') as policies,
       (select count(*) from pg_proc where proname like 'rpc_%') as rpcs;
-- expect policies >= 30, rpcs >= 9
```

## Environment (Phase M)

Frontend (public): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`,
`VITE_API_BASE_URL`.
Worker secrets: `SUPABASE_URL` (vars ok), `SUPABASE_SERVICE_ROLE_KEY`,
`BACHS_*`, `CLOUDINARY_*`, `FRONTEND_ORIGIN`.

## Rollback

The Firebase project remains untouched. Rolling back = redeploying the previous
git tag + restoring `VITE_FIREBASE_*` env vars and `FIREBASE_*` worker secrets.
