# Required Credentials & Access

Owner must provide before the relevant phase. Never committed to the repo.

| Credential | Needed for | Where stored | Phase | Status |
| --- | --- | --- | --- | --- |
| Firebase web config (`VITE_FIREBASE_*`) | Frontend client | `.env.local` (gitignored) | 2 | ✅ obtained (pawmart-web) |
| Firestore API enablement + DB | Database | Firebase Console action | 2 | ✅ done |
| Firebase Storage setup | Media/documents | Firebase Console → Storage → Get Started | 2 | ⚠️ owner action needed |
| Blaze billing plan | Cloud Functions deploy + Scheduler | Firebase Console | 2+ | ⚠️ required — functions deploy blocked |
| Service account JSON | Seed script vs live project | local env `GOOGLE_APPLICATION_CREDENTIALS` | 2 | optional (`scripts/seed-firestore-cli.mjs` works via CLI login) |
| Java 17+ | Emulator suite | local install | 2 | ⚠️ not installed here |
| Google + Email/Password providers | Auth methods | Firebase Console → Authentication | 3 | ⚠️ verify enabled (only these two are approved) |
| Resend API key + verified domain | Transactional email | `functions:secrets` | 5 | pending |
| Bachs sandbox keys + webhook secret | Payments | `functions:secrets` | 5 | pending |
| Bachs live keys | Launch | `functions:secrets` | 7 | pending |
| Google Maps browser key (restricted) | Checkout autocomplete | `VITE_GOOGLE_MAPS_API_KEY` | 4 | pending |
| Domain DNS for hosting/email | Launch | — | 7 | pending |
| Decision: live-animal transport partners | Deliveries | — | 4 | pending |
