# Firebase Setup — PawMart (project `animal-global`)

## Current project state

| Resource | Status |
| --- | --- |
| Firebase project | `animal-global` (#627959430172) — owner account connected via CLI |
| Web App | `pawmart-web` — App ID `1:627959430172:web:140b83398bea191fbab3d9` |
| Hosting site | `animal-global` (present) |
| Firestore | **API not enabled** — owner must enable (below) |
| Auth / Storage / Functions / Billing | Not yet provisioned — see checklist |

## Manual steps required in Firebase Console

1. **Enable Firestore** — open
   https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=animal-global
   → Enable, then create a `(default)` database (production mode, location
   `nam5` or nearest region).
2. **Enable Authentication providers** (Phase 3) — Email/Password and Google
   **only**. Facebook, Apple and Phone authentication are intentionally not used.
3. **Storage** — default bucket `animal-global.firebasestorage.app` exists;
   folders are namespaced by rules (see `docs/FIREBASE_STORAGE.md`).
4. **Billing** — Cloud Functions + scheduled functions require the Blaze plan.
5. **Indexes** — deploy via CLI (below) after Firestore exists.
6. **App Check** — recommended for production (reCAPTCHA Enterprise).

## CLI deployment (after Firestore API is enabled)

```bash
firebase login
firebase deploy --project animal-global --only firestore:rules,firestore:indexes,storage
cd functions && npm install && npm run build && cd ..
firebase deploy --project animal-global --only functions   # requires Blaze
```

## Seed development data

```bash
# Against emulator:
firebase emulators:start
FIRESTORE_EMULATOR_HOST=localhost:8080 node scripts/seed-firestore.mjs

# Against the live project (dev only — seeds DEMO-* docs):
#   set GOOGLE_APPLICATION_CREDENTIALS=<service-account.json> first
node scripts/seed-firestore.mjs
```

## Emulator suite

`firebase emulators:start` needs Java 17+. Emulator ports: auth 9099,
firestore 8080, storage 9199, functions 5001, UI 4000. Set
`VITE_USE_FIREBASE_EMULATOR=true` in `.env.local` to point the app at them.

## Environment variables

See `.env.example`. Client config uses `VITE_FIREBASE_*` vars (public web
config — not secrets). Server secrets (Bachs, Resend) go to Functions secrets:

```bash
firebase functions:secrets:set BACHS_API_KEY
firebase functions:secrets:set BACHS_WEBHOOK_SECRET
firebase functions:secrets:set RESEND_API_KEY
```
