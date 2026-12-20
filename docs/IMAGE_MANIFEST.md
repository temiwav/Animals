# Image Manifest

All animal listing images are served from `public/images/` — no hotlinking.

## Phase 4.1 additions (Unsplash License — free for commercial use, no attribution required, attribution kept anyway)

| File | Breed shown | Photographer | Source |
|---|---|---|---|
| `public/images/cat-russian-blue.jpg` | Russian Blue | Milada Vigerova (@milada_vigerova) | https://unsplash.com/photos/0TPAlZ87mzk |
| `public/images/cat-abyssinian.jpg` | Abyssinian (ticked tabby representative) | Vidak (@vidak) | https://unsplash.com/photos/Cp-VMtmBAL8 |

Downloaded 2026-12-20, resized to ≤900px, JPEG.

## Phase 1 images (pre-existing)

`dog-*.jpg`, `cat-*.jpg` in `public/images/` — licensed stock/AI-generated
assets curated in Phase 1; no external hotlinks. If the provenance of a
specific file needs re-verification, re-download from the original licence
source and update this manifest.

## Rules for future images

- Staff uploads for animal listings are admin-only (planned: Cloudinary free
  tier for public images — 25 GB/25 credits/month, commercial use allowed,
  no card required; signed uploads via the backend).
- **Never** place medical records, identity docs or customer files on public
  image hosting. Private medical documents remain disabled until a private
  object store is provisioned (Firebase Storage requires Blaze).
