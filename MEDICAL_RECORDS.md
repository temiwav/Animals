# PawMart — Medical Documentation (Firebase)

## Model

`animals/{animalId}/medicalRecords/{recordId}` — one or more records per
animal; structured sub-fields (vaccinations, examinations, medications,
microchip) as document arrays; files under
`animals/{id}/medicalRecords/{id}/documents/{docId}` with `storagePath` into
`medical-docs/{animalId}/{docId}/`. Full field list: `docs/FIRESTORE_SCHEMA.md`.

## Lifecycle

`pending → verified | rejected` via `verifyMedicalRecord` callable —
restricted to `veterinarian`, `superAdmin`, `storeManager`; writes
`verifiedBy/verifiedAt/rejectionReason` + `auditLogs`. Demo seed records are
always `pending` — never fabricated verification.

## Access

- Public animal pages: `healthSummary` + verification badge only.
- Verified purchasers: read `documents` where `status=verified &&
  customerVisible` (Firestore rules check `purchaserOrderId`).
- Files: no public URLs — `generateMedicalDocumentAccess` returns a
  5-minute signed URL after staff-or-purchaser check (`docs/FIREBASE_STORAGE.md`).
- Uploads: vet/admin via Storage rules (≤20MB, image/PDF).

## Honesty rules

Never mark demo records verified; never claim veterinary approval that has not
occurred; UI shows actual record status only.
