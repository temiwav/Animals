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

---

## Breed reference images (Phase Q)

`public/animals/{cats|dogs}/{breed-slug}/breed-ref-*.jpg` — 4 freely-licensed reference
photos per breed fetched from Wikimedia Commons by `scripts/fetch-breed-images.mjs`.
Full provenance (Commons file page, author, licence, attribution) is recorded in
`docs/BREED_IMAGES_MANIFEST.json`. These are breed-reference images only — they must
never be presented as photos of a specific animal for sale.

## Owner-supplied animal photos (Phase Q)

Extracted from `animals.zip` (Desktop). These appear to be photos of actual animals
offered for sale — supply name/sex/age/breed per animal before publishing a listing:

- `public/animals/cats/ragdoll/blue-bicolor-ragdoll/photo-01..03.jpg` — Blue Bicolor Ragdoll cat (3 photos)
- `public/animals/cats/unclassified/pure-white-longhaired/photo-01..02.jpg` — white longhaired cat, **breed not identified** (2 photos)
