# PawMart — Firestore Schema

Firestore is a document database: collections and subcollections are designed
around access patterns, not joins. Money is stored as **integer cents**
(`*Cents` fields) with an explicit `currency` — never floats.

## Top-level collections

### Catalogue
- `animalCategories/{id}` — `slug`, `name`, `imageUrl`, `sortOrder`, `active`.
- `breeds/{id}` — `categoryId`, `categorySlug`, `slug`, `name`, `origin`,
  `sizeClass`, `temperament[]`, `careNotes`, `imageUrl`, `active`.
- `animals/{animalId}` — one doc per physical animal:
  `animalCode` (e.g. `PM-D-0001`), `name`, `categoryId`, `categorySlug`,
  `breedId`, `breedSlug`, `breedName`, `dateOfBirth` (Timestamp),
  `gender`, `weightKg`, `colour`, `size`, `description`,
  `priceCents`, `originalPriceCents`, `currency`,
  `status` (`draft|available|reserved|sold|unavailable|archived`),
  `published`, `featured`, `bestseller`, `isDemo`,
  `locationLabel`, `locationCountry`, `locationRegion`,
  `healthSummary`, `medicalVerificationStatus` (`pending|verified|rejected`),
  `microchipped`, `vaccinated`, `primaryImage`,
  `createdAt`, `updatedAt` (server timestamps).
  - Subcollection `animals/{id}/images/{imageId}` — `url`, `storagePath`,
    `kind`, `alt`, `sortOrder`, `primary`.
  - Subcollection `animals/{id}/medicalRecords/{recordId}` — `status`,
    `notes`, `verifiedBy`, `verifiedAt`, `rejectionReason`.
  - Subcollection `animals/{id}/medicalRecords/{recordId}/documents/{docId}` —
    `docType`, `title`, `storagePath` (`medical-docs/{animalId}/{docId}/file`),
    `status`, `customerVisible`, `uploadedBy`, `verifiedBy`, `verifiedAt`,
    `rejectionReason`, `purchaserOrderId` (set when the animal is ordered —
    used by rules to grant the purchaser read access).
  - Structured medical entries (vaccinations, exams, medications, microchip)
    are arrays inside the record doc — read together, no extra queries.
    `vaccinations[]`: `{vaccine, administeredOn, expiresOn, batchNumber, vetName}`
    `examinations[]`: `{examinedOn, vetName, vetLicense, clinic, outcome, notes}`
    `medications[]`: `{medication, dosage, startedOn, endedOn, reason}`
    `microchip`: `{chipNumber, implantedOn, registry}`

### Users & commerce
- `users/{uid}` — `displayName`, `phone`, `photoURL`, `createdAt`.
  **Role claims live in Auth custom claims, never here.**
  - Subcollections: `addresses/{id}`, `wishlist/{animalId}`, `cart/{cartItemId}`,
    `notifications/{id}`.
- `orders/{orderId}` — `orderCode`, `customerId`, `status`, `subtotalCents`,
  `discountCents`, `deliveryFeeCents`, `totalCents`, `currency`,
  `paymentMethod`, `podCommitmentPct/Cents`, `podBalanceCents`,
  `deliveryMethod`, `addressId`, `addressSnapshot`, recipient/contact fields,
  `idempotencyKey`, `placedAt`, `paidAt`, `summary` (denormalised totals for
  idempotent reads).
  - Subcollections `items/{itemId}` (`animalId`, `animalCode`, `name`,
    `unitPriceCents`, `discountCents`, `finalPriceCents`) and
    `statusHistory/{eventId}` (`from`, `to`, `by`, `at`).
- `inventoryReservations/{reservationId}` — `animalId`, `customerId`,
  `orderId?`, `status` (`active|released|expired|consumed`),
  `createdAt`, `expiresAt`, `releasedAt`.
- `payments/{paymentId}` — `orderId`, `customerId`, `provider`
  (`bachs|pod_fee|pod_balance`), `reference`, `amountCents`, `currency`,
  `status`, `raw`.
- `transactions/{id}` — append-only ledger: `paymentId`, `type`, `amountCents`,
  `externalRef`, `raw`.
- `webhookEvents/{id}` — `provider`, `eventId` (doc id for idempotency),
  `payload`, `processedAt`.
- `deliveries/{orderId}` — `method`, `status`, `carrier`, `trackingRef`,
  `scheduledFor`, `deliveredAt`, `podCollectedCents`.

### Promotions & ops
- `discounts/{id}` — `name`, `type`, `value`, `minSpendCents`, `minItems`,
  `appliesTo` (`all|category|breed|animal`), `targetIds[]`, `startsAt`,
  `endsAt`, `active`, `maxRedemptions`, `timesRedeemed`.
- `coupons/{id}` — `code`, `discountId`, `active`, `maxRedemptions`, `timesRedeemed`.
- `couponRedemptions/{id}` — `couponId`, `orderId`, `userId`, `redeemedAt`.
- `reviews/{id}` — `animalId`, `customerId`, `rating`, `title`, `body`, `status`.
- `newsletterSubscriptions/{email}` — `subscribedAt`, `unsubscribedAt`.
- `destinationCompliance/{countryCode-categoryId}` — `deliveryMethods[]`,
  `requiredDocs[]`, `enabled`.
- `businessSettings/{key}` — `value`, `isPublic`.
- `staff/{uid}` — `roles[]`, `assignedBy`, `updatedAt` (mirror of claims).
- `auditLogs/{id}` — `actorId`, `action`, `entity`, `entityId`, extras, `createdAt`.

## Query patterns & indexes

- Storefront: `animals where published==true && status in [available,reserved,sold]`
  `orderBy createdAt desc` (+ equality filters on `categorySlug`, `breedSlug`,
  `featured`, `bestseller`) → composite indexes in `firestore.indexes.json`.
- Price sort uses `priceCents asc`.
- Search: prefix/term matching client-side on the fetched page; dedicated
  `searchTerms[]` token array can be added later if server-side matching is needed.
- Customer orders: `orders where customerId==uid orderBy placedAt desc`.
- Expiry sweep: `inventoryReservations where status==active && expiresAt<now`.

## Integrity strategy

- Single-sale: `createOrder`/`reserveAnimal` run inside Firestore transactions;
  an animal's `status` transition is atomic; order-item docs carry `animalId`,
  and reservation docs are single-active-per-animal enforced transactionally.
- Referential integrity: IDs stored on documents + Cloud Function validation;
  orphaned subcollection docs are cleaned by `cancelOrder`/`expireReservations`.
- Retention: `webhookEvents`, `auditLogs` retained indefinitely (export to BigQuery
  later); expired reservations may be purged by a scheduled job in Phase 6.

## Phase 6 additions

- `veterinaryProviders/{id}` — clinic/vet details; staff read, vet/admin write.
- `transactions/{id}` — Bachs payment transactions (Phase 5): reference,
  orderId/orderCode, customerId, checkoutId, chargeId, amountCents, currency,
  kind (full|pod_commitment), status, timestamps. Rules: owner get, staff list.
- `animals/{id}/images/{imageId}` — image metadata (url, alt, caption,
  sortOrder, primary, source, attribution/licence, dimensions).
- `animals` canonical fields: categorySlug ('dogs'|'cats'), breedId/breedSlug/
  breedName, priceCents, discountCents, status, published, featured, size,
  primaryImage, medicalVerificationStatus, adminNotes, isDemo.
- `deliveries/{id}` — orderId/orderCode, customerId, courier fields,
  status (pending→assigned→dispatched→in_transit→delivered|failed|cancelled).
  Written only via `adminSaveDelivery` (Worker).
- `businessSettings/{id}` — deliveryFees, podCommitmentPct, storeInfo,
  announcementMessage; public read only when isPublic, write superAdmin only.
- `auditLogs` — immutable; written by backend only, staff read.
