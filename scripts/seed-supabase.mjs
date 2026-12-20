#!/usr/bin/env node
// PawMart — Supabase demo seed (dev only). Mirrors the old Firestore seed:
// categories, breeds, 20 DEMO-* animals + primary images, public settings.
// Idempotent upserts by fixed ids. Never touches non-demo data.
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/seed-supabase.mjs [--cleanup]

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars.')
  process.exit(1)
}
const H = {
  apikey: SUPABASE_SERVICE_ROLE_KEY,
  Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
  'Content-Type': 'application/json',
  Prefer: 'resolution=merge-duplicates,return=minimal',
}
const rest = (p, init = {}) => fetch(`${SUPABASE_URL}/rest/v1/${p}`, { ...init, headers: { ...H, ...init.headers } })
const upsert = async (table, rows) => {
  const res = await rest(table, { method: 'POST', body: JSON.stringify(rows) })
  if (!res.ok) { console.error(`${table}:`, await res.text()); process.exit(1) }
}

const cats = [
  { id: 'dogs', slug: 'dogs', name: 'Dogs', sortOrder: 1 },
  { id: 'cats', slug: 'cats', name: 'Cats', sortOrder: 2 },
]
const dog = (slug, name, origin, size, temperament) =>
  ({ id: `dogs-${slug}`, categoryId: 'dogs', categorySlug: 'dogs', slug, name, origin, sizeClass: size, temperament, active: true })
const cat = (slug, name, origin, size, temperament) =>
  ({ ...dog(slug, name, origin, size, temperament), id: `cats-${slug}`, categoryId: 'cats', categorySlug: 'cats' })

const breeds = [
  dog('golden-retriever', 'Golden Retriever', 'Scotland', 'large', ['Friendly', 'Intelligent', 'Devoted']),
  dog('german-shepherd', 'German Shepherd', 'Germany', 'large', ['Confident', 'Loyal', 'Courageous']),
  dog('french-bulldog', 'French Bulldog', 'France', 'small', ['Playful', 'Adaptable', 'Smart']),
  dog('labrador-retriever', 'Labrador Retriever', 'Canada', 'large', ['Outgoing', 'Gentle', 'Agile']),
  dog('siberian-husky', 'Siberian Husky', 'Siberia', 'large', ['Energetic', 'Mischievous', 'Loyal']),
  dog('beagle', 'Beagle', 'England', 'medium', ['Merry', 'Curious', 'Friendly']),
  dog('dachshund', 'Dachshund', 'Germany', 'small', ['Clever', 'Lively', 'Devoted']),
  dog('poodle', 'Poodle', 'Germany', 'medium', ['Proud', 'Active', 'Very smart']),
  dog('shih-tzu', 'Shih Tzu', 'Tibet', 'small', ['Affectionate', 'Playful', 'Outgoing']),
  dog('rottweiler', 'Rottweiler', 'Germany', 'giant', ['Loyal', 'Confident', 'Guardian']),
  cat('persian', 'Persian', 'Iran', 'medium', ['Calm', 'Sweet', 'Quiet']),
  cat('british-shorthair', 'British Shorthair', 'United Kingdom', 'medium', ['Easygoing', 'Calm', 'Loyal']),
  cat('maine-coon', 'Maine Coon', 'United States', 'large', ['Gentle', 'Sociable', 'Playful']),
  cat('siamese', 'Siamese', 'Thailand', 'medium', ['Vocal', 'Affectionate', 'Social']),
  cat('scottish-fold', 'Scottish Fold', 'Scotland', 'small', ['Sweet', 'Soft-spoken', 'Adaptable']),
  cat('sphynx', 'Sphynx', 'Canada', 'medium', ['Energetic', 'Loving', 'Curious']),
  cat('russian-blue', 'Russian Blue', 'Russia', 'medium', ['Gentle', 'Reserved', 'Loyal']),
  cat('abyssinian', 'Abyssinian', 'Ethiopia', 'medium', ['Active', 'Curious', 'Playful']),
  cat('bengal', 'Bengal', 'United States', 'medium', ['Athletic', 'Clever', 'Active']),
  cat('ragdoll', 'Ragdoll', 'United States', 'large', ['Docile', 'Trusting', 'Relaxed']),
]

// [code, name, breedId, breedSlug, breedName, catSlug, monthsAgo, gender, kg, colour, size, price, orig, status, featured, bestseller, loc, desc, img]
const animals = [
  ['DEMO-D-0001', 'Bailey', 'dogs-golden-retriever', 'golden-retriever', 'Golden Retriever', 'dogs', 3, 'male', 7.2, 'Golden', 'large', 145000, 165000, 'available', true, true, 'Manchester, UK', 'Confident, people-oriented Golden Retriever puppy from health-tested parents.', '/images/dog-retriever-golden.jpg'],
  ['DEMO-D-0002', 'Rex', 'dogs-german-shepherd', 'german-shepherd', 'German Shepherd', 'dogs', 5, 'male', 14.5, 'Black & tan', 'large', 180000, 210000, 'available', true, true, 'Leeds, UK', 'Alert, confident German Shepherd puppy — parents hip-scored.', '/images/dog-german-shepherd.jpg'],
  ['DEMO-D-0003', 'Coco', 'dogs-french-bulldog', 'french-bulldog', 'French Bulldog', 'dogs', 4, 'female', 5.4, 'Fawn', 'small', 240000, null, 'available', false, true, 'London, UK', 'Cheerful French Bulldog puppy, ideal for apartment living.', '/images/dog-bulldog-french.jpg'],
  ['DEMO-D-0004', 'Max', 'dogs-labrador-retriever', 'labrador-retriever', 'Labrador Retriever', 'dogs', 3, 'male', 6.8, 'Chocolate', 'large', 125000, 140000, 'available', true, false, 'Bristol, UK', 'Bouncy, food-motivated Labrador pup.', '/images/dog-labrador.jpg'],
  ['DEMO-D-0005', 'Nova', 'dogs-siberian-husky', 'siberian-husky', 'Siberian Husky', 'dogs', 6, 'female', 12.3, 'Grey & white', 'large', 160000, null, 'reserved', false, false, 'Glasgow, UK', 'Striking, energetic Husky — needs an experienced, active home.', '/images/dog-husky.jpg'],
  ['DEMO-D-0006', 'Buddy', 'dogs-beagle', 'beagle', 'Beagle', 'dogs', 4, 'male', 5.9, 'Tricolour', 'medium', 95000, null, 'available', false, false, 'York, UK', 'Merry, nose-led Beagle puppy.', '/images/dog-beagle.jpg'],
  ['DEMO-D-0007', 'Daisy', 'dogs-dachshund', 'dachshund', 'Dachshund', 'dogs', 5, 'female', 4.2, 'Red', 'small', 110000, 125000, 'available', false, false, 'Bath, UK', 'Sweet, lively miniature Dachshund.', '/images/dog-dachshund.jpg'],
  ['DEMO-D-0008', 'Teddy', 'dogs-poodle', 'poodle', 'Poodle', 'dogs', 4, 'male', 6.4, 'Apricot', 'medium', 135000, null, 'available', false, false, 'Oxford, UK', 'Bright, hypoallergenic-coat Standard Poodle puppy.', '/images/dog-poodle-standard.jpg'],
  ['DEMO-C-0001', 'Cleo', 'cats-persian', 'persian', 'Persian', 'cats', 4, 'female', 2.1, 'Cream', 'small', 120000, 145000, 'available', true, true, 'London, UK', 'Serene, doll-faced Persian kitten with a luxurious coat.', '/images/cat-persian.jpg'],
  ['DEMO-C-0002', 'Oliver', 'cats-british-shorthair', 'british-shorthair', 'British Shorthair', 'cats', 3, 'male', 1.8, 'Blue', 'medium', 135000, null, 'available', false, true, 'Kent, UK', 'Plush-coated British Shorthair kitten — calm and sturdy.', '/images/cat-british-shorthair.jpg'],
  ['DEMO-C-0003', 'Moose', 'cats-maine-coon', 'maine-coon', 'Maine Coon', 'cats', 5, 'male', 3.9, 'Brown tabby', 'large', 150000, 170000, 'available', true, false, 'Edinburgh, UK', 'Sociable Maine Coon kitten showing the breed’s signature size.', '/images/cat-maine-coon.jpg'],
  ['DEMO-C-0004', 'Suki', 'cats-siamese', 'siamese', 'Siamese', 'cats', 4, 'female', 1.9, 'Seal point', 'medium', 110000, null, 'available', false, false, 'Cambridge, UK', 'Chatty, people-focused Siamese kitten.', '/images/cat-siamese.jpg'],
  ['DEMO-C-0005', 'Zara', 'cats-bengal', 'bengal', 'Bengal', 'cats', 6, 'female', 3.1, 'Rosetted', 'medium', 210000, null, 'reserved', false, false, 'London, UK', 'Glitter-coated Bengal kitten — athletic and clever.', '/images/cat-bengal.jpg'],
  ['DEMO-C-0006', 'Willow', 'cats-ragdoll', 'ragdoll', 'Ragdoll', 'cats', 3, 'female', 1.6, 'Blue bicolour', 'large', 140000, 155000, 'available', false, false, 'Norwich, UK', 'Floppy, trusting Ragdoll kitten.', '/images/cat-ragdoll.jpg'],
  ['DEMO-D-0009', 'Milo', 'dogs-shih-tzu', 'shih-tzu', 'Shih Tzu', 'dogs', 3, 'male', 2.8, 'Gold & white', 'small', 105000, null, 'available', false, false, 'Liverpool, UK', 'Affectionate Shih Tzu pup — calm indoors and playful in short bursts.', '/images/dog-shihtzu.jpg'],
  ['DEMO-D-0010', 'Rocky', 'dogs-rottweiler', 'rottweiler', 'Rottweiler', 'dogs', 5, 'male', 15.2, 'Black & mahogany', 'giant', 170000, null, 'sold', false, false, 'Birmingham, UK', 'Confident, well-socialised Rottweiler pup from health-tested lines. For experienced owners.', '/images/dog-rottweiler.jpg'],
  ['DEMO-C-0007', 'Fergus', 'cats-scottish-fold', 'scottish-fold', 'Scottish Fold', 'cats', 5, 'male', 2.7, 'Grey', 'small', 160000, null, 'available', false, false, 'Glasgow, UK', 'Sweet Scottish Fold kitten — receives additional orthopaedic screening before sale.', '/images/cat-scottish-fold.jpg'],
  ['DEMO-C-0008', 'Pixel', 'cats-sphynx', 'sphynx', 'Sphynx', 'cats', 4, 'female', 1.4, 'Pink', 'medium', 190000, null, 'available', false, false, 'London, UK', 'Warm, wrinkly Sphynx kitten — energetic, dog-like in devotion, indoor companion.', '/images/cat-sphynx.jpg'],
  ['DEMO-C-0009', 'Storm', 'cats-russian-blue', 'russian-blue', 'Russian Blue', 'cats', 4, 'male', 1.9, 'Blue', 'medium', 125000, null, 'available', false, false, 'Leeds, UK', 'Plush, silver-tipped Russian Blue kitten — quietly devoted, happiest in a calm home.', '/images/cat-russian-blue.jpg'],
  ['DEMO-C-0010', 'Amber', 'cats-abyssinian', 'abyssinian', 'Abyssinian', 'cats', 5, 'female', 2.0, 'Ruddy', 'medium', 145000, 160000, 'available', false, false, 'Bristol, UK', 'Bright, ticked Abyssinian kitten — endlessly curious and always in motion.', '/images/cat-abyssinian.jpg'],
]

// --cleanup: delete only DEMO animals (+cascading images) — nothing else.
if (process.argv.includes('--cleanup')) {
  const res = await rest('animals?isDemo=eq.true', { method: 'DELETE' })
  if (!res.ok) { console.error(await res.text()); process.exit(1) }
  console.log('Removed DEMO-* animals (images cascade). Breeds/settings untouched.')
  process.exit(0)
}

await upsert('animalCategories', cats)
console.log(`categories: ${cats.length}`)
await upsert('breeds', breeds)
console.log(`breeds: ${breeds.length}`)

const now = new Date()
const animalRows = animals.map(([code, name, breedId, breedSlug, breedName, catSlug, monthsAgo, gender, kg, colour, size, price, orig, status, feat, best, loc, desc, img]) => {
  const dob = new Date(now); dob.setMonth(dob.getMonth() - monthsAgo)
  return {
    id: code, animalCode: code, name, categoryId: catSlug, categorySlug: catSlug,
    breedId, breedSlug, breedName,
    dateOfBirth: dob.toISOString().slice(0, 10), gender, weightKg: kg, colour, size,
    description: desc, priceCents: price, originalPriceCents: orig, currency: 'USD',
    status, published: true, featured: feat, bestseller: best, isDemo: true,
    locationLabel: loc, healthSummary: 'First vaccination course complete, microchipped, vet examined.',
    medicalVerificationStatus: 'pending', microchipped: true, vaccinated: true,
    primaryImage: img, listedAt: now.toISOString(), createdAt: now.toISOString(), updatedAt: now.toISOString(),
  }
})
await upsert('animals', animalRows)
console.log(`animals: ${animalRows.length}`)
await upsert('animal_images', animalRows.map((a) => ({
  id: `${a.id}-primary`, animalId: a.id, url: a.primaryImage, alt: a.name,
  sortOrder: 0, primary: true, source: 'bundled',
})))
console.log(`images: ${animalRows.length}`)
await upsert('business_settings', [
  { id: 'podCommitmentPct', data: { value: 20 }, isPublic: true },
  { id: 'announcementMessage', data: { value: 'Free delivery on eligible animal purchases' }, isPublic: true },
  { id: 'deliveryFees', data: { standardFeeCents: 4900, expressMultiplier: 2, pickupFeeCents: 0 }, isPublic: true },
])
console.log('settings: 3')
console.log('Seed complete.')
