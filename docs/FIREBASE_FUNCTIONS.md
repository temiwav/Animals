# PawMart — Cloud Functions (v2, TypeScript)

Source: `functions/src/index.ts` + `helpers.ts`. Deploy:
`firebase deploy --only functions` (requires Blaze plan).

| Function | Type | Role required | Purpose |
| --- | --- | --- | --- |
| `reserveAnimal` | callable | any signed-in user | Transactional single-animal reservation (30 min TTL) |
| `releaseReservation` | callable | owner or orderManager/superAdmin | Cancel a reservation, restore `available` |
| `expireReservations` | scheduled (15 min) | system | Batch-release TTL-expired reservations |
| `createOrder` | callable | any signed-in user | Atomic order: validates animals, DB-side pricing, auto-discounts, POD split, order reservations, idempotencyKey |
| `cancelOrder` | callable | owner or orderManager/superAdmin | Cancel + restore availability + release reservations + status history |
| `verifyMedicalRecord` | callable | veterinarian / superAdmin / storeManager | Transition record `pending→verified|rejected` + audit |
| `generateMedicalDocumentAccess` | callable | staff, or purchaser of the animal | 5-min signed URL for a `medical-docs/` file |
| `calculateDiscount` | callable | any signed-in user | Validate coupon code → discountCents |
| `assignStaffRole` | callable | superAdmin | Set custom claims + mirror to `staff/{uid}` |

## Conventions

- Errors: `HttpsError` codes (`unauthenticated`, `permission-denied`,
  `not-found`, `failed-precondition`, `already-exists`, `invalid-argument`).
- All money in integer cents (`*Cents`); currency `USD`.
- All privileged mutations write `auditLogs` entries.
- Inventory mutations only inside `runTransaction`.
- Payment functions (Bachs initiation/webhook, POD fee) arrive in Phase 5
  and must not be deployed until their secrets exist.

## Emulators

`cd functions && npm install && npm run build`
`firebase emulators:start` (needs Java 17+) — functions on :5001.
