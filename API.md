# PawMart — API Surface (Firebase)

Two interfaces: direct Firestore reads (rule-gated) and callable Cloud
Functions for trusted operations.

## A. Firestore reads (client, rule-governed)

| Resource | Access |
| --- | --- |
| `animals` | public read where `published && status∈[available,reserved,sold]`; staff read all |
| `animals/{id}/images` | public read |
| `breeds`, `animalCategories` | public read where `active`; admin write |
| `users/{uid}/{addresses,wishlist,cart,notifications}` | owner only |
| `orders`, `payments`, `deliveries` | owner by `customerId`, or staff |
| `medicalRecords` | summary public; `documents` staff or verified purchaser |
| `businessSettings` (`isPublic`), `destinationCompliance`, `discounts`, `coupons` | public read of active/enabled rows |
| `reviews` | public read of `approved` |

Frontend services: `services/catalogue.ts` (`fetchAnimals`, `fetchAnimal`,
`fetchBreeds`, `subscribeNewsletter`) + hooks `useAnimals`, `useAnimal`,
`useBreeds` (TanStack Query, 60s staleTime).

## B. Callable functions (`functions/` — see docs/FIREBASE_FUNCTIONS.md)

`reserveAnimal`, `releaseReservation`, `createOrder`, `cancelOrder`,
`verifyMedicalRecord`, `generateMedicalDocumentAccess`, `calculateDiscount`,
`assignStaffRole`; scheduled `expireReservations`.

Client usage: `services/orders.ts` wraps `httpsCallable` with typed
request/response. All functions enforce auth + role via custom claims.

## C. Conventions

- Money: integer cents; `currency` on every priced document.
- Errors: `HttpsError` codes; client displays generic message, logs detail.
- Idempotency: `createOrder.idempotencyKey`; webhook dedupe `webhookEvents`.
- Pagination: `limit` + cursor (`startAfter`) on catalogue queries — UI adds
  "load more" in Phase 4 polish; current pages fetch ≤100 docs.
