# PawMart

PawMart is an international animal ecommerce marketplace, initially specialising in
individually managed dogs and cats. Customers can discover animals, explore breeds,
view veterinary documentation, purchase animals, and track delivery. A comprehensive
administration backend manages inventory, medical verification, orders, payments and staff.

## Brand

- Orange paw-print logo + "PawMart" wordmark
- Primary green `#064B35`, deep green `#073D2D`, orange `#F58220`
- Warm cream `#FFF9F0`, soft beige `#F5EFE5`, text `#17251F`
- Interface direction follows the Frisk ecommerce layout reference (see `docs/DESIGN.md`)

## Tech stack

| Layer      | Choice                                                        |
| ---------- | ------------------------------------------------------------- |
| Frontend   | React 18 + TypeScript + Vite + Tailwind + shadcn-style + Lucide |
| Backend    | **Firebase** — project `animal-global`                        |
| Database   | Supabase Postgres (document model, see `docs/FIRESTORE_SCHEMA.md`) |
| Auth       | Supabase Authentication (custom claims for staff roles)       |
| Storage    | Cloudinary (worker-signed uploads; private medical assets)    |
| Edge API   | Cloudflare Worker `pawmart-api` (cron reservation expiry)     |
| Security   | `firestore.rules` + `storage.rules` + custom claims           |
| Payments   | Bachs gateway + configurable Payment on Delivery (Phase 5)    |
| Maps       | Google Maps Platform (Phase 4)                                |
| Email      | Resend (Phase 5)                                              |
| Testing    | Vitest, React Testing Library, rules/emulator tests           |
| Hosting    | Any static host — Vercel / Cloudflare Pages / Netlify SPA        |

## Repository layout

```
src/               React storefront (Phase 1+)
  lib/supabase.ts  Supabase client · services/  data access (PostgREST)
  services/        Firestore service layer (catalogue, orders, registry)
  hooks/           TanStack Query hooks (useAnimals, useAnimal, useBreeds)
functions/         Cloud Functions v2 (TypeScript, Admin SDK)
firestore.rules    Firestore security rules
storage.rules      Storage security rules
firestore.indexes.json  Composite indexes
scripts/           seed-firestore.mjs (DEMO-* data, admin SDK)
supabase/          REMOVED — Supabase discontinued (see CHANGELOG)
docs/              MIGRATION.md (Firebase→Supabase inventory + rollback)
```

## Quick start

```bash
npm install
cp .env.example .env.local   # VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY + VITE_API_BASE_URL
npm run dev                  # http://localhost:5173
```

Without `.env.local` the app runs on the bundled demo catalogue (marked
"Demo catalogue") — it never silently fakes a backend connection.

## Status

Phase 3 (Firebase auth + customer accounts) complete — see `PROGRESS.md`.
