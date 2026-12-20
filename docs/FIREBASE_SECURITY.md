# PawMart — Firebase Security Architecture

## Role model

Trusted roles live in **Firebase Auth custom claims**, set only by the
`assignStaffRole` Cloud Function (superAdmin-only):

`superAdmin, storeManager, veterinarian, orderManager, financeManager, deliveryManager`

`staff/{uid}` mirrors claims for admin UI listing but is not authoritative.
`users/{uid}` profile docs can never carry role fields — rules block updates
to `role`, `isStaff`, `customClaims` keys.

## Firestore rules (`firestore.rules`)

Deny-by-default; last rule matches nothing else.

- **Anon/public**: read `published && status∈{available,reserved,sold}` animals,
  active breeds/categories, animal images, public businessSettings, enabled
  destinationCompliance, active discounts/coupons, approved reviews; may
  create newsletter subscriptions.
- **Customers**: own `users/{uid}` + subcollections (addresses, wishlist, cart,
  notifications); read own orders/payments/deliveries via `customerId`.
- **Orders / payments / reservations / transactions / deliveries / webhooks /
  audit logs**: no client writes at all — Cloud Functions (Admin SDK) only.
- **Medical records**: public summary on animal; `documents` subcollection
  readable by vet/admin, or a purchaser when `status=verified &&
  customerVisible && purchaserOrderId.customerId == uid`.
- **Reviews**: create as `pending` by owner; edit own pending; staff moderate.

## Storage rules (`storage.rules`)

- `animal-images|animal-videos|business-assets`: public read; admin write with
  MIME + size validation (10MB images / 100MB video).
- `profile-images/{uid}/`: owner writes (folder must equal uid), public read.
- `medical-docs/`: **zero anonymous/customer access**; vet/admin read+write
  (≤20MB, image/pdf), admin delete. Customers reach files via
  `generateMedicalDocumentAccess` — a function that checks role, purchase and
  verification state, then issues a 5-minute signed URL.

## Function-side checks

Admin SDK bypasses rules, so every privileged callable independently verifies
`req.auth.uid` and `req.auth.token` claims (`requireAuth`/`requireRole` in
`functions/src/helpers.ts`), validates inputs, writes `auditLogs`, and uses
transactions for inventory mutations.

## Additional hardening

- App Check (reCAPTCHA Enterprise) to be enabled for prod callables + Firestore.
- Idempotency: `createOrder` accepts `idempotencyKey`; webhook dedupe via
  `webhookEvents/{eventId}` doc ids.
- Rate limiting: Firebase callable throttling + App Check; newsletter endpoint
  is create-only.
