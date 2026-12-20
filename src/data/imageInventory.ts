// Complete inventory of bundled animal images (public/images/).
// Used by the admin image picker so staff can associate existing licensed
// assets with animals without uploading. Licences: docs/IMAGE_MANIFEST.md.

export interface InventoryImage {
  id: string
  filename: string
  path: string
  animalType: 'dog' | 'cat'
  breedSlug: string
  breedName: string
  alt: string
  attribution: string
  licence: string
}

const u = (id: string, filename: string, animalType: 'dog' | 'cat', breedSlug: string, breedName: string, attribution = 'PawMart curated stock (Phase 1)') => ({
  id, filename, path: `/images/${filename}`, animalType, breedSlug, breedName,
  alt: `${breedName} ${animalType} — PawMart listing photo`, attribution,
  licence: 'See docs/IMAGE_MANIFEST.md',
})

export const IMAGE_INVENTORY: InventoryImage[] = [
  u('img-dog-golden', 'dog-retriever-golden.jpg', 'dog', 'golden-retriever', 'Golden Retriever'),
  u('img-dog-golden-2', 'dog-retriever-golden-2.jpg', 'dog', 'golden-retriever', 'Golden Retriever'),
  u('img-dog-golden-3', 'dog-retriever-golden-3.jpg', 'dog', 'golden-retriever', 'Golden Retriever'),
  u('img-dog-gsd', 'dog-german-shepherd.jpg', 'dog', 'german-shepherd', 'German Shepherd'),
  u('img-dog-frenchie', 'dog-bulldog-french.jpg', 'dog', 'french-bulldog', 'French Bulldog'),
  u('img-dog-lab', 'dog-labrador.jpg', 'dog', 'labrador-retriever', 'Labrador Retriever'),
  u('img-dog-husky', 'dog-husky.jpg', 'dog', 'siberian-husky', 'Siberian Husky'),
  u('img-dog-beagle', 'dog-beagle.jpg', 'dog', 'beagle', 'Beagle'),
  u('img-dog-dachshund', 'dog-dachshund.jpg', 'dog', 'dachshund', 'Dachshund'),
  u('img-dog-poodle', 'dog-poodle-standard.jpg', 'dog', 'poodle', 'Poodle'),
  u('img-dog-shihtzu', 'dog-shihtzu.jpg', 'dog', 'shih-tzu', 'Shih Tzu'),
  u('img-dog-rottweiler', 'dog-rottweiler.jpg', 'dog', 'rottweiler', 'Rottweiler'),
  u('img-cat-persian', 'cat-persian.jpg', 'cat', 'persian', 'Persian'),
  u('img-cat-bsh', 'cat-british-shorthair.jpg', 'cat', 'british-shorthair', 'British Shorthair'),
  u('img-cat-maine', 'cat-maine-coon.jpg', 'cat', 'maine-coon', 'Maine Coon'),
  u('img-cat-siamese', 'cat-siamese.jpg', 'cat', 'siamese', 'Siamese'),
  u('img-cat-bengal', 'cat-bengal.jpg', 'cat', 'bengal', 'Bengal'),
  u('img-cat-ragdoll', 'cat-ragdoll.jpg', 'cat', 'ragdoll', 'Ragdoll'),
  u('img-cat-scottish', 'cat-scottish-fold.jpg', 'cat', 'scottish-fold', 'Scottish Fold'),
  u('img-cat-sphynx', 'cat-sphynx.jpg', 'cat', 'sphynx', 'Sphynx'),
  u('img-cat-russian', 'cat-russian-blue.jpg', 'cat', 'russian-blue', 'Russian Blue',
    'Milada Vigerova via Unsplash (unsplash.com/photos/0TPAlZ87mzk)'),
  u('img-cat-abyssinian', 'cat-abyssinian.jpg', 'cat', 'abyssinian', 'Abyssinian',
    'Vidak via Unsplash (unsplash.com/photos/Cp-VMtmBAL8)'),
]
