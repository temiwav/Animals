# PawMart — Security Architecture (Firebase)

Authoritative details: `docs/FIREBASE_SECURITY.md`, `firestore.rules`,
`storage.rules`, `functions/src/helpers.ts`.

## Principles

- **Deny by default** — explicit allow rules only, in both Firestore and Storage.
- **Roles in Auth custom claims**, set only by `assignStaffRole` (superAdmin).
  Role data never lives in user-editable profile documents.
- **No client writes** to orders, payments, reservations, transactions,
  deliveries, webhooks, audit logs — Cloud Functions (Admin SDK) only, each
  re-verifying auth/role/inputs.
- **Money = integer cents**, all pricing/discount math server-side.
- **Private medical docs** — `medical-docs/` path, vet/admin direct access,
  customers via audited 5-min signed URLs after purchase + verification checks.
- **Audit logging** on every privileged mutation.
- **Idempotency** — `createOrder` key; `webhookEvents` doc-id dedupe.
- **Upload validation** — MIME allowlists + size caps in storage.rules.
- **Secrets** — web config vars are public-by-design; all real secrets live in
  Functions secrets / Secret Manager. Never in repo or client bundle.
- **App Check** recommended for production (see FIREBASE_SETUP checklist).

## Threat notes

- Double-sale prevented transactionally (status transition + active-reservation
  check in the same `runTransaction`).
- Privilege escalation blocked at both layers: rules (`unchanged` guard) and
  function-side `requireRole` on claims.
- Signed-URL issuance is audited (`access_medical_doc` events).
- Replay resistance: webhook `eventId` doc ids + function idempotency.
