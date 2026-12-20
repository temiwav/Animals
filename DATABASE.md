# PawMart — Database Design

**Platform: Cloud Firestore (Firebase project `animal-global`).**

The previous PostgreSQL/Supabase design is obsolete and preserved only in git
history. The authoritative document schema now lives in:

- `docs/FIRESTORE_SCHEMA.md` — collections, fields, subcollections, indexes
- `firestore.indexes.json` — composite indexes
- `firestore.rules` — access model

## Summary

Top-level collections: `animalCategories`, `breeds`, `animals`, `users`,
`staff`, `orders`, `inventoryReservations`, `payments`, `transactions`,
`webhookEvents`, `discounts`, `coupons`, `couponRedemptions`, `deliveries`,
`reviews`, `newsletterSubscriptions`, `destinationCompliance`,
`businessSettings`, `auditLogs`.

Subcollections: `animals/{id}/images`, `animals/{id}/medicalRecords` (+nested
`documents`), `users/{uid}/{addresses,wishlist,cart,notifications}`,
`orders/{id}/{items,statusHistory}`.

Conventions: integer-cent monetary fields (`*Cents` + `currency`), server
timestamps, `animalCode` human-readable IDs, statuses
`draft|available|reserved|sold|unavailable|archived`, medical
`pending|verified|rejected`.

Integrity: single-sale via transactional status transitions +
single-active-reservation rule inside `runTransaction` (see
`functions/src/index.ts`); orders/payments/reservations are
function-write-only per `firestore.rules`.
