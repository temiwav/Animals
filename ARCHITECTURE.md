# PawMart — Technical Architecture

> Backend platform: **Firebase** (project `animal-global`). Supabase was
> discontinued; earlier Postgres design is preserved in `CHANGELOG.md` history.

## 1. Overview

```
┌────────────┐  HTTPS / Firebase JS SDK   ┌───────────────────────────────┐
│ React SPA  │ ─────────────────────────▶ │ Firebase                      │
│ (Vite,     │  Firestore · Auth · Storage │  • Cloud Firestore            │
│  Hosting)  │                            │  • Authentication (+claims)   │
└────────────┘                            │  • Cloud Storage              │
      │                                   │  • Cloud Functions v2 (Admin) │
      │                                   └───────────────┬───────────────┘
      │                                                   │
      │            ┌─────────────────┐   ┌────────────┐   ▼
      └───────────▶│ Google Maps API │   │ Bachs Pay  │  Resend email
                   └─────────────────┘   └─────┬──────┘  (Phase 5)
                                               │ webhooks → HTTP function
                                               ▼
                                       Firestore + auditLogs
```

## 2. Frontend

- React 18 + TS + Vite, Tailwind tokens (PawMart palette), shadcn-style UI,
  Lucide, React Router v6, TanStack Query for server state.
- `src/lib/firebase/` — single init point (`config/app/auth/firestore/
  storage/functions`), env-driven, optional emulator connectors.
- `src/services/` — catalogue (Firestore queries → `Animal` view model),
  orders (callable function client), registry (sync animal lookup for cart).
- `src/hooks/useCatalogue` — `useAnimals/useAnimal/useBreeds`; when Firebase
  isn't configured they serve the labelled demo dataset (`isDemo` flag →
  "Demo catalogue" badge). Demo fallback is explicit, never fake success.

## 3. Backend

- **Firestore** — document schema in `docs/FIRESTORE_SCHEMA.md`; integer-cent
  money; subcollections for animal images/medical records, user subcollections
  for cart/wishlist/addresses/notifications, order `items`/`statusHistory`.
- **Auth** — Firebase Auth; staff powers carried in custom claims set by
  `assignStaffRole` function only.
- **Storage** — namespaced folders; `medical-docs` private with signed URLs.
- **Functions v2** (`functions/`, TypeScript, Admin SDK): reservation,
  ordering, medical verification, document access, role assignment, coupons.
  Scheduled `expireReservations` every 15 min.

## 4. Key flows

**Purchase:** client adds animal → checkout → `createOrder` callable runs one
Firestore transaction: locks/validates animals, prices & discounts from DB,
creates order + items + 60-min reservations → payment (Bachs, Phase 5) →
webhook marks paid → animals `sold`. POD: commitment-fee split computed
server-side.

**Single-sale guarantees:** animal `status` transitions only inside
transactions; one active reservation per animal enforced transactionally;
`order.items.animalId` recorded atomically.

**Medical docs:** private Storage path `medical-docs/{animalId}/{docId}/`;
customer access only via `generateMedicalDocumentAccess` (role or
purchase + verified + customerVisible → 5-min signed URL).

## 5. Environments

| env | frontend | backend |
| --- | --- | --- |
| dev | localhost:5173 | Emulator Suite or `animal-global` dev data (DEMO-*) |
| prod | Firebase Hosting `animal-global` | `animal-global` |

See `docs/FIREBASE_SETUP.md` for provisioning steps.
