# Image Manifest

All animal listing images are served from `public/images/` — no hotlinking, no
external URLs. Machine-readable inventory: `src/data/imageInventory.ts`
(validated by `src/lib/admin.test.ts` — every path must exist).

## Inventory (22 files)

| File | Species | Breed | Attribution / licence |
|---|---|---|---|
| dog-retriever-golden.jpg | dog | Golden Retriever | PawMart curated stock (Phase 1) |
| dog-retriever-golden-2.jpg | dog | Golden Retriever | PawMart curated stock (Phase 1) |
| dog-retriever-golden-3.jpg | dog | Golden Retriever | PawMart curated stock (Phase 1) |
| dog-german-shepherd.jpg | dog | German Shepherd | PawMart curated stock (Phase 1) |
| dog-bulldog-french.jpg | dog | French Bulldog | PawMart curated stock (Phase 1) |
| dog-labrador.jpg | dog | Labrador Retriever | PawMart curated stock (Phase 1) |
| dog-husky.jpg | dog | Siberian Husky | PawMart curated stock (Phase 1) |
| dog-beagle.jpg | dog | Beagle | PawMart curated stock (Phase 1) |
| dog-dachshund.jpg | dog | Dachshund | PawMart curated stock (Phase 1) |
| dog-poodle-standard.jpg | dog | Poodle | PawMart curated stock (Phase 1) |
| dog-shihtzu.jpg | dog | Shih Tzu | PawMart curated stock (Phase 1) |
| dog-rottweiler.jpg | dog | Rottweiler | PawMart curated stock (Phase 1) |
| cat-persian.jpg | cat | Persian | PawMart curated stock (Phase 1) |
| cat-british-shorthair.jpg | cat | British Shorthair | PawMart curated stock (Phase 1) |
| cat-maine-coon.jpg | cat | Maine Coon | PawMart curated stock (Phase 1) |
| cat-siamese.jpg | cat | Siamese | PawMart curated stock (Phase 1) |
| cat-bengal.jpg | cat | Bengal | PawMart curated stock (Phase 1) |
| cat-ragdoll.jpg | cat | Ragdoll | PawMart curated stock (Phase 1) |
| cat-scottish-fold.jpg | cat | Scottish Fold | PawMart curated stock (Phase 1) |
| cat-sphynx.jpg | cat | Sphynx | PawMart curated stock (Phase 1) |
| cat-russian-blue.jpg | cat | Russian Blue | Milada Vigerova, Unsplash (unsplash.com/photos/0TPAlZ87mzk) — Unsplash License |
| cat-abyssinian.jpg | cat | Abyssinian (representative) | Vidak, Unsplash (unsplash.com/photos/Cp-VMtmBAL8) — Unsplash License |

## Metadata in Firestore

Per-animal image metadata lives in `animals/{id}/images/{imageId}`:
`url`, `alt`, `caption`, `sortOrder`, `primary`, `source` (`library`|`cloudinary`),
`attribution`, `licence`, `width`, `height`, `bytes`, `format`, `updatedAt`.
The flat `animals/{id}.primaryImage` field is kept in sync for the catalogue.

## Staff uploads

Optional **Cloudinary unsigned uploads** (free tier — verify current limits on
their site; no card required at time of writing). Configure:

- `VITE_CLOUDINARY_CLOUD_NAME`
- `VITE_CLOUDINARY_UPLOAD_PRESET` (unsigned preset, JPEG/PNG/WebP ≤ 8 MB, folder `pawmart/animals/`)

Without these, the admin image manager offers the licensed library picker only.

## Rules for future images

- Public listing images only — **never** medical records, identity docs or
  customer files on public image hosting.
- Private medical documents remain disabled until a private object store is
  provisioned (Firebase Storage requires Blaze).
