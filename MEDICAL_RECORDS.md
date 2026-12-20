# PawMart — Medical Documentation (Firebase)

## Model

`animals/{animalId}/medicalRecords/{recordId}` — one or more records per
animal; structured fields (vaccinations, examinations, medications, microchip);
files under
`animals/{id}/medicalRecords/{recordId}/documents/{docId}` holding only
metadata (`publicId`, `filename`, `format`, `bytes`, `status`,
`customerVisible`). Full field list: `docs/FIRESTORE_SCHEMA.md`.

## Private file storage — Cloudinary `authenticated` assets

Private veterinary documents are uploaded as Cloudinary **`type=authenticated`**
objects (no public URL) under `pawmart/medical/{animalId}/{recordId}/`.
This works on the free tier without Firebase Blaze and without a public bucket.

- Upload: staff calls `getMedicalUploadSignature` (Worker) → direct signed
  upload → `registerMedicalDocument` records the `publicId` on the record.
- Delivery: `generateMedicalDocumentAccess` verifies role/entitlement and
  returns a ~10-minute signed Cloudinary URL — the only way to read a file.
- `CLOUDINARY_API_SECRET` stays in Worker secrets; the browser never sees it.

## Lifecycle

`pending_review → verified | rejected` via `verifyMedicalRecord` —
restricted to `veterinarian`, `superAdmin`, `storeManager`; writes
`verifiedBy/verifiedAt/rejectionReason` + `auditLogs`. Passing `documentId`
verifies a single supporting document instead of the record. Documents are
additionally gated by `customerVisible` — set only by staff at verification.
Demo seed records are always `pending` — never fabricated verification.

## Access

- Public animal pages: `healthSummary` + verification badge only.
- Staff (vet/admin): list + verify + open documents.
- Verified purchasers: `listSharedMedicalDocuments` (backend entitlement check —
  an order containing the animal) then per-document signed URLs. Firestore
  rules keep document `list` staff-only; purchasers get `get` only.
- Uploads: ≤8 MB, JPEG/PNG/WebP (+PDF accepted by staff flow).

## Honesty rules

Never mark demo records verified; never claim veterinary approval that has not
occurred; UI shows actual record status only.
