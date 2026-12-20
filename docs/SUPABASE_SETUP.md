# Supabase Setup — PawMart

## Prerequisites
- Supabase CLI (`npm i -g supabase` or scoop/brew) and Docker for `supabase start`,
  or a hosted Supabase project.
- No credentials are committed. Copy `.env.example` → `.env.local`.

## Local development (Supabase CLI)

```bash
supabase start            # boots local Postgres/Auth/Storage (requires Docker)
supabase db reset         # applies supabase/migrations/* then supabase/seed.sql
npm run dev               # storefront at http://localhost:5173
```

Then put the local URL/anon key printed by `supabase start` into `.env.local`:

```
VITE_SUPABASE_URL=http://localhost:54321
VITE_SUPABASE_ANON_KEY=<anon key from supabase start>
```

Without env vars the app runs on the bundled demo catalogue (badge "Demo
catalogue" appears on shop pages) — never silently fake backend calls.

## Hosted project

1. Create project at supabase.com.
2. `supabase link --project-ref <ref>`
3. `supabase db push` — applies migrations:
   - `20261220000100_schema.sql` — 36 tables, enums, `animal_listings` view,
     `handle_new_user` trigger.
   - `20261220000200_functions.sql` — `has_role`, `is_staff`, `reserve_animal`,
     `release_reservation`, `expire_reservations`, `create_order`,
     `verify_medical_document`, `audit`.
   - `20261220000300_rls.sql` — RLS enabled on every table + policies.
   - `20261220000400_storage.sql` — buckets + storage.object policies.
4. `supabase db seed` (dev only) — DEMO-* animal records, breeds, compliance.
5. Deploy edge functions: `supabase functions deploy reservation-sweep medical-sign-url`.
6. Schedule `reservation-sweep` (Supabase cron / scheduled functions, ~15 min).
7. Set function secrets (`supabase secrets set …`) — see `.env.example`.

## Storage buckets

| bucket | public | notes |
| --- | --- | --- |
| animal-images | yes | staff writes only |
| animal-videos | yes | staff writes only |
| medical-docs | **no** | vet/staff access; customers get signed URLs via `medical-sign-url` |
| profile-images | yes | users write only into `<uid>/` folder |
| business-assets | yes | staff writes only |

## Inventory safety

- `order_items.animal_id` unique → an animal is sold at most once.
- Partial unique index `one_active_reservation_per_animal`.
- `create_order()` locks animal rows (`for update`), validates status + prices
  from DB, creates order/items/reservations in one transaction.
- `expire_reservations()` releases TTL-expired reservations (cron).

## Testing checklist (requires credentials)

- [ ] migrations apply cleanly (`db reset`)
- [ ] anon reads `animal_listings` but not `medical_documents`
- [ ] `create_order` rejects unavailable animals
- [ ] double `create_order` for the same animal → second fails (unique index)
- [ ] expired reservation releases the animal
- [ ] non-vet `verify_medical_document` → forbidden
- [ ] customer signed-URL only after purchase + verified + customer_visible
