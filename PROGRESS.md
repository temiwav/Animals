# PawMart — Progress Tracker

| Phase | Scope | Status | Report |
| --- | --- | --- | --- |
| 0 | Audit, branding, interface spec, architecture, docs | ✅ Complete | docs/ROADMAP.md + this file |
| 1 | Frontend foundation (Frisk-style UI) | ✅ Complete | Customer storefront, demo data, local cart/wishlist |
| 2 | Backend | ✅ Firebase migration | Supabase removed → Firebase: Firestore schema+rules+indexes, Storage rules, Functions v2, services wired; deploy blocked pending Firestore API enablement (docs/FIREBASE_SETUP.md) |
| 3 | Auth & customer accounts | ⬜ | — |
| 4 | Catalogue, cart, checkout | ⬜ | — |
| 5 | Bachs payments & finance | ⬜ | — |
| 6 | Admin & veterinary dashboards | ⬜ | — |
| 7 | QA, security audit, production deploy | ⬜ | — |

## Phase 0 notes

- `Animals` repo existed on GitHub (temiwav/Animals) but was empty; cloned
  and initialised with this documentation baseline.
- No existing application code, migrations, or Supabase config found —
  greenfield build.
- Deliverables: README, ARCHITECTURE, DATABASE, API, AUTHENTICATION, PAYMENTS,
  MEDICAL_RECORDS, SECURITY, DEPLOYMENT, docs/{DESIGN,ROADMAP,CREDENTIALS}.
