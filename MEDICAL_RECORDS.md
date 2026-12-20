# PawMart — Medical Documentation

## Model

`medical_records` 1:1 with `animals`; child tables `vaccinations`,
`veterinary_examinations`, `medical_documents` (see `DATABASE.md`). Files live in
private bucket `medical-docs`; access via `medical-sign-url` Edge Function
issuing short-lived signed URLs.

## Document types

vaccination, deworming, veterinary exam, lab result, certificate, microchip,
medication history, medical condition, other.

## Status lifecycle

`pending → verified | rejected` (rejection requires `rejection_reason`).
Only `veterinarian`, `super_admin` (and `store_manager` for ops oversight) can
verify — enforced by RLS + `verify-medical` function + `audit_logs` entry.
Verification records `verified_by`, `verified_at`, vet licence on exams.

## Customer visibility

- Public animal page shows health summary + "medical report available" flag.
- Full documents only where `customer_visible = true` and `status = verified`,
  and (for sensitive docs) after purchase via the customer's order linkage.
- Never fabricate reports; UI surfaces actual verified state only.

## Uploads

- Staff/vet upload via admin; file-type + size validation; virus-scan hook
  deferred to Phase 6 hardening list.
- Storage path convention: `medical-docs/{animal_id}/{doc_id}.{ext}`.
