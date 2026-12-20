# PawMart — Authentication

Provider: **Firebase Authentication** (project `animal-global`).

## Approved methods (Phase 3)

| Method | Notes |
| --- | --- |
| Email + password | Registration, login, email verification, forgot/reset password, resend verification. |
| Google OAuth | `GoogleAuthProvider` via popup, with redirect fallback. |

Facebook, Apple and phone/OTP authentication are **not part of this application** and are not configured.

## Frontend implementation

- `src/lib/firebase/auth.ts` — initialized Auth instance.
- `src/services/auth.ts` — sign-in wrappers + `friendlyAuthError` (customer-safe messages for invalid credentials, unverified email, disabled accounts, popup issues, rate limiting, network failures).
- `src/services/users.ts` — `users/{uid}` profile creation/reads/updates and address subcollection CRUD.
- `src/contexts/AuthContext.tsx` — `onAuthStateChanged` listener, profile loading, `needsVerification` (password users only — Google-verified users are not forced through a second check), `suspended` state.
- `src/components/ProtectedRoute.tsx` — redirects unauthenticated users to `/login` preserving `state.from`; blocks suspended and unverified accounts.

## Registration flow

1. `createUserWithEmailAndPassword` → `updateProfile` displayName → `sendEmailVerification`.
2. `users/{uid}` profile created (`role: 'customer'`, `accountStatus: 'active'`); Firestore rules enforce these values on create and block client edits to `role`/`accountStatus`.
3. User lands on `/verify-email`; `sendEmailVerification` can be resent; the page polls `user.reload()` and unblocks on `emailVerified`.
4. Google sign-up: `signInWithPopup` → `ensureUserProfile` creates the profile if absent (never duplicates — keyed by UID).

## Password recovery

- `sendPasswordResetEmail` from `/forgot-password`; `/reset-password?oobCode=…` calls `confirmPasswordReset` (Firebase-hosted action page also works).

## Sessions

- "Remember me" toggles `browserLocalPersistence` vs `browserSessionPersistence` before sign-in.
- Google redirect sign-in result consumed via `getRedirectResult` in `AuthProvider`.

## Protected routes

Public: `/`, `/shop`, `/dogs`, `/cats`, `/breeds`, `/breeds/:slug`, `/animal/:id`, `/offers`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/about`, `/contact`, `/cart`.
Protected: `/account`, `/orders`, `/wishlist`, `/checkout`, `/medical-records`.

Route guards are UX only — Firestore rules and Cloud Functions enforce real access.

## RBAC

- Customer role lives in `users/{uid}.role` (display only).
- **Privileged roles are Firebase Auth custom claims** (`superAdmin`, `storeManager`, `veterinarian`, `orderManager`, `financeManager`, `deliveryManager`), set server-side by the `assignStaffRole` Cloud Function. Clients can never promote themselves — rules check `request.auth.token`, never profile fields.

## Security notes

- No passwords stored in Firestore — Firebase Auth owns credentials.
- Email/password users can't reach protected routes until `emailVerified`.
- `suspended`/`disabled` profiles are blocked client-side *and* operations requiring staff claims fail server-side regardless.
- Authorised domains: `localhost` works by default; add the production domain in Firebase Console → Authentication → Settings → Authorized domains.
