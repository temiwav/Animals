// PawMart — Firestore seed via the local Firebase CLI OAuth token (dev only).
// Uses the Firestore REST API so no service-account key or Admin credential is
// required; the CLI login's owner permissions authorize the writes.
//   node scripts/seed-firestore-cli.mjs
//
// Seeds ONLY DEMO-* animals (isDemo: true). Idempotent by fixed doc ids.

import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const CLIENT_ID = '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com'
const CLIENT_SECRET = 'j9iVZfS8kkCEFUPaAeJV0sAi'
const PROJECT = 'animal-global'
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`

const { tokens } = JSON.parse(readFileSync(join(homedir(), '.config', 'configstore', 'firebase-tools.json'), 'utf8'))
if (!tokens?.refresh_token) { console.error('Run `firebase login` first.'); process.exit(1) }

const tok = await (await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, refresh_token: tokens.refresh_token, grant_type: 'refresh_token' }),
})).json()
if (!tok.access_token) { console.error('Could not mint access token:', tok); process.exit(1) }
const H = { Authorization: `Bearer ${tok.access_token}`, 'Content-Type': 'application/json' }

// --- Firestore REST field helpers ---
const f = {
  s: (v) => ({ stringValue: v }),
  i: (v) => ({ integerValue: String(v) }),
  d: (v) => ({ doubleValue: v }),
  b: (v) => ({ booleanValue: v }),
  t: (d) => ({ timestampValue: d.toISOString() }),
  a: (arr) => ({ arrayValue: { values: arr.map(f.s) } }),
  n: () => ({ nullValue: null }),
}

async function put(path, fields) {
  const mask = Object.keys(fields).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&')
  const res = await fetch(`${BASE}/${path}?${mask}`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields }) })
  if (!res.ok) throw new Error(`PATCH ${path}: ${res.status} ${await res.text()}`)
}

const cats = [
  { id: 'dogs', name: 'Dogs', sortOrder: 1 },
  { id: 'cats', name: 'Cats', sortOrder: 2 },
]
const dog = (slug, name, origin, size, temperament) =>
  ({ id: `dogs-${slug}`, categoryId: 'dogs', categorySlug: 'dogs', slug, name, origin, sizeClass: size, temperament })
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
]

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

// --cleanup: delete only DEMO-* animals and their image subdocs (never breeds,
// categories, settings or non-demo records).
if (process.argv.includes('--cleanup')) {
  const q = await (await fetch(`${BASE}:runQuery`, {
    method: 'POST', headers: H,
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'animals' }], where: { fieldFilter: { field: { fieldPath: 'isDemo' }, op: 'EQUAL', value: { booleanValue: true } } } } }),
  })).json()
  const docs = (q ?? []).filter((r) => r.document).map((r) => r.document.name)
  for (const name of docs) {
    const imgs = await (await fetch(`https://firestore.googleapis.com/v1/${name}/images`, { headers: H })).json()
    for (const i of imgs.documents ?? []) {
      await fetch(`https://firestore.googleapis.com/v1/${i.name}`, { method: 'DELETE', headers: H })
    }
    const rec = await fetch(`https://firestore.googleapis.com/v1/${name}`, { method: 'DELETE', headers: H })
    if (!rec.ok) console.error('delete failed', name)
  }
  console.log(`Removed ${docs.length} DEMO-* animal docs (+ image subdocs). Breeds/settings untouched.`)
  process.exit(0)
}

const now = new Date()
for (const c of cats) await put(`animalCategories/${c.id}`, { name: f.s(c.name), sortOrder: f.i(c.sortOrder), active: f.b(true) })
for (const b of breeds) await put(`breeds/${b.id}`, {
  categoryId: f.s(b.categoryId), categorySlug: f.s(b.categorySlug), slug: f.s(b.slug), name: f.s(b.name),
  origin: f.s(b.origin), sizeClass: f.s(b.sizeClass), temperament: f.a(b.temperament), active: f.b(true),
})
for (const a of animals) {
  const [code, name, breedId, breedSlug, breedName, catSlug, monthsAgo, gender, kg, colour, size, price, orig, status, feat, best, loc, desc, img] = a
  const dob = new Date(now); dob.setMonth(dob.getMonth() - monthsAgo)
  await put(`animals/${code}`, {
    animalCode: f.s(code), name: f.s(name), categoryId: f.s(catSlug), categorySlug: f.s(catSlug),
    breedId: f.s(breedId), breedSlug: f.s(breedSlug), breedName: f.s(breedName),
    dateOfBirth: f.t(dob), gender: f.s(gender), weightKg: f.d(kg), colour: f.s(colour), size: f.s(size),
    description: f.s(desc), priceCents: f.i(price), originalPriceCents: orig == null ? f.n() : f.i(orig), currency: f.s('USD'),
    status: f.s(status), published: f.b(true), featured: f.b(feat), bestseller: f.b(best), isDemo: f.b(true),
    locationLabel: f.s(loc), healthSummary: f.s('First vaccination course complete, microchipped, vet examined.'),
    medicalVerificationStatus: f.s('pending'),
    microchipped: f.b(true), vaccinated: f.b(true), primaryImage: f.s(img),
    createdAt: f.t(now), updatedAt: f.t(now),
  })
  await put(`animals/${code}/images/primary`, { url: f.s(img), alt: f.s(name), sortOrder: f.i(0), primary: f.b(true) })
}
await put('businessSettings/podCommitmentPct', { value: f.i(20), isPublic: f.b(true) })
await put('businessSettings/announcementMessage', { value: f.s('Free delivery on eligible animal purchases'), isPublic: f.b(true) })
for (const cc of ['US', 'GB', 'DE', 'FR', 'ES', 'IT', 'NL', 'IE'])
  for (const catId of ['dogs', 'cats'])
    await put(`destinationCompliance/${cc}-${catId}`, {
      countryCode: f.s(cc), categoryId: f.s(catId), deliveryMethods: f.a(['standard', 'express', 'pickup']), enabled: f.b(true),
    })

console.log(`Seeded ${cats.length} categories, ${breeds.length} breeds, ${animals.length} DEMO animals into ${PROJECT}`)
