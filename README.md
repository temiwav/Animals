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

| Layer      | Choice                                             |
| ---------- | -------------------------------------------------- |
| Frontend   | React 18 + TypeScript + Vite + Tailwind + shadcn/ui + Lucide |
| Backend    | Supabase (PostgreSQL, Edge Functions, Storage, Auth) |
| Payments   | Bachs gateway + configurable Payment on Delivery   |
| Maps       | Google Maps Platform (Places Autocomplete, Geocoding) |
| Email      | Resend                                             |
| Testing    | Vitest, React Testing Library, Playwright          |
| Hosting    | Vercel (frontend) + Supabase (backend)             |

## Repository layout

```
docs/            Design spec, roadmap, credentials checklist
README.md        This file
ARCHITECTURE.md  System architecture
DATABASE.md      PostgreSQL schema design
API.md           API surface (PostgREST + Edge Functions)
AUTHENTICATION.md Supabase Auth design
PAYMENTS.md      Bachs + Payment-on-Delivery design
MEDICAL_RECORDS.md Veterinary documentation system
SECURITY.md      Threat model, RLS, secrets handling
DEPLOYMENT.md    Vercel + Supabase deployment
PROGRESS.md      Phase tracker
CHANGELOG.md     Release history
```

Application source is added starting Phase 1 under `apps/web`, `apps/api`
(Supabase functions), `packages/shared` and `supabase/migrations`.

## Status

Phase 0 complete — repository audit, brand identity, interface specification and
technical architecture. See `PROGRESS.md` for the phase tracker.
