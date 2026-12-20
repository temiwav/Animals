# PawMart — Firebase Storage

Default bucket: `animal-global.firebasestorage.app`.

## Folder layout

```
animal-images/{animalId}/{file}     public read · admin write · ≤10MB images
animal-videos/{animalId}/{file}     public read · admin write · ≤100MB video
business-assets/{file}              public read · admin write · ≤10MB images
profile-images/{uid}/{file}         public read · owner write  · ≤5MB images
medical-docs/{animalId}/{docId}/{file}
                                    PRIVATE — vet/admin read+write · ≤20MB
                                    (image/* or application/pdf)
                                    customers via signed URLs only
```

## Rules

See `storage.rules` — deny-by-default, role checks via custom claims,
MIME allowlists, size caps, owner-folder enforcement for profile images,
admin-only deletes on `medical-docs`.

## Access patterns

- Public animal media: `getDownloadURL(ref)` — CDN-backed public URLs.
- Medical files: never expose public URLs. Client calls
  `generateMedicalDocumentAccess(animalId, storagePath)`; the function
  verifies staff role OR (purchase + verified record), then returns a
  5-minute signed URL and writes an audit log.
- Uploads (Phase 6 admin UI): `uploadBytes` to the correct folder; rules
  reject wrong MIME/oversize server-side.
