# PawMart — Deployment (Firebase)

## Targets

- **Frontend**: Firebase Hosting site `animal-global` (`firebase deploy --only hosting`;
  `firebase.json` rewrites → SPA fallback). Vercel remains an alternative —
  `vercel.json` is kept for that path.
- **Backend**: `firebase deploy --only firestore:rules,firestore:indexes,storage,functions`.
- **Scheduled jobs**: `expireReservations` (Cloud Scheduler via `onSchedule`).

## Environments

- `.env.local` (gitignored) — `VITE_FIREBASE_*` web config + emulator toggle.
- Functions secrets: `firebase functions:secrets:set <NAME>` (Phase 5 keys).

## Pipeline (Phase 7)

1. `npm run typecheck && npm test && npm run build`
2. `cd functions && npm run build`
3. `firebase deploy` (rules first, then functions, then hosting)
4. Smoke: homepage → animal detail → (Phase 4+) checkout.

## Rollback

- Hosting: Firebase Console → Hosting → release history → rollback.
- Rules/functions: redeploy previous git tag.

## Manual console steps

Firestore API enablement, database creation, Auth providers, App Check,
Blaze billing — all listed in `docs/FIREBASE_SETUP.md`.
