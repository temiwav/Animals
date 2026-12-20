// PawMart — Firestore seed script (development only).
//
// Usage:
//   Emulator : FIRESTORE_EMULATOR_HOST=localhost:8080 node scripts/seed-firestore.mjs
//   Production(dev project): set GOOGLE_APPLICATION_CREDENTIALS to a service
//             account JSON, then run the same command WITHOUT the emulator var.
//
// Seeds ONLY DEMO-* animal documents (isDemo: true). Never mark medical
// records verified. Safe to re-run (idempotent by fixed doc ids).

import { initializeApp } from 'firebase-admin/app'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'

const projectId = process.env.GCLOUD_PROJECT || 'animal-global'
initializeApp({ projectId })
const db = getFirestore()

const cats = [
  { id: 'dogs', name: 'Dogs', sortOrder: 1, imageUrl: '/images/dog-labrador.jpg' },
  { id: 'cats', name: 'Cats', sortOrder: 2, imageUrl: '/images/cat-maine-coon.jpg' },
]

const dog = (slug, name, origin, size, temperament, image) =>
  ({ id: `dogs-${slug}`, categoryId: 'dogs', categorySlug: 'dogs', slug, name, origin, sizeClass: size, temperament, imageUrl: image, active: true })
const cat = (slug, name, origin, size, temperament, image) =>
  ({ ...dog(slug, name, origin, size, temperament, image), id: `cats-${slug}`, categoryId: 'cats', categorySlug: 'cats' })

const breeds = [
  dog('golden-retriever', 'Golden Retriever', 'Scotland', 'large', ['Friendly', 'Intelligent', 'Devoted'], '/images/dog-retriever-golden.jpg'),
  dog('german-shepherd', 'German Shepherd', 'Germany', 'large', ['Confident', 'Loyal', 'Courageous'], '/images/dog-german-shepherd.jpg'),
  dog('french-bulldog', 'French Bulldog', 'France', 'small', ['Playful', 'Adaptable', 'Smart'], '/images/dog-bulldog-french.jpg'),
  dog('labrador-retriever', 'Labrador Retriever', 'Canada', 'large', ['Outgoing', 'Gentle', 'Agile'], '/images/dog-labrador.jpg'),
  dog('siberian-husky', 'Siberian Husky', 'Siberia', 'large', ['Energetic', 'Mischievous', 'Loyal'], '/images/dog-husky.jpg'),
  dog('beagle', 'Beagle', 'England', 'medium', ['Merry', 'Curious', 'Friendly'], '/images/dog-beagle.jpg'),
  dog('dachshund', 'Dachshund', 'Germany', 'small', ['Clever', 'Lively', 'Devoted'], '/images/dog-dachshund.jpg'),
  dog('poodle', 'Poodle', 'Germany', 'medium', ['Proud', 'Active', 'Very smart'], '/images/dog-poodle-standard.jpg'),
  dog('shih-tzu', 'Shih Tzu', 'Tibet', 'small', ['Affectionate', 'Playful', 'Outgoing'], '/images/dog-shihtzu.jpg'),
  dog('rottweiler', 'Rottweiler', 'Germany', 'giant', ['Loyal', 'Confident', 'Guardian'], '/images/dog-rottweiler.jpg'),
  cat('persian', 'Persian', 'Iran', 'medium', ['Calm', 'Sweet', 'Quiet'], '/images/cat-persian.jpg'),
  cat('british-shorthair', 'British Shorthair', 'United Kingdom', 'medium', ['Easygoing', 'Calm', 'Loyal'], '/images/cat-british-shorthair.jpg'),
  cat('maine-coon', 'Maine Coon', 'United States', 'large', ['Gentle', 'Sociable', 'Playful'], '/images/cat-maine-coon.jpg'),
  cat('siamese', 'Siamese', 'Thailand', 'medium', ['Vocal', 'Affectionate', 'Social'], '/images/cat-siamese.jpg'),
  cat('bengal', 'Bengal', 'United States', 'medium', ['Active', 'Curious', 'Athletic'], '/images/cat-bengal.jpg'),
  cat('ragdoll', 'Ragdoll', 'United States', 'large', ['Relaxed', 'Gentle', 'Devoted'], '/images/cat-ragdoll.jpg'),
  cat('scottish-fold', 'Scottish Fold', 'Scotland', 'small', ['Sweet', 'Soft-spoken', 'Adaptable'], '/images/cat-scottish-fold.jpg'),
  cat('sphynx', 'Sphynx', 'Canada', 'medium', ['Energetic', 'Loving', 'Curious'], '/images/cat-sphynx.jpg'),
]

// [code, name, breedId, breedSlug, breedName, catSlug, dobMonthsAgo, gender, kg, colour, size, priceCents, origCents, status, featured, bestseller, location, desc, img]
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
]

async function main() {
  const batch = db.batch()
  for (const c of cats) batch.set(db.collection('animalCategories').doc(c.id), { ...c, active: true })
  for (const b of breeds) batch.set(db.collection('breeds').doc(b.id), b)

  for (const a of animals) {
    const [code, name, breedId, breedSlug, breedName, catSlug, monthsAgo, gender, kg, colour, size, price, orig, status, feat, best, loc, desc, img] = a
    const dob = new Date(); dob.setMonth(dob.getMonth() - monthsAgo)
    const ref = db.collection('animals').doc(code)
    batch.set(ref, {
      animalCode: code, name, categoryId: catSlug, categorySlug: catSlug,
      breedId, breedSlug, breedName,
      dateOfBirth: Timestamp.fromDate(dob), gender, weightKg: kg, colour, size,
      description: desc, priceCents: price, originalPriceCents: orig, currency: 'USD',
      status, published: true, featured: feat, bestseller: best, isDemo: true,
      locationLabel: loc, healthSummary: 'First vaccination course complete, microchipped, vet examined.',
      medicalVerificationStatus: 'pending', // demo records are NEVER verified
      microchipped: true, vaccinated: true, primaryImage: img,
      createdAt: Timestamp.now(), updatedAt: Timestamp.now(),
    })
    batch.set(ref.collection('images').doc('primary'), { url: img, alt: name, sortOrder: 0, primary: true })
    batch.set(ref.collection('medicalRecords').doc('main'), {
      status: 'pending', notes: 'Demo record — awaiting veterinary review.',
      createdAt: Timestamp.now(),
    })
  }

  // Business settings + destination compliance.
  batch.set(db.collection('businessSettings').doc('podCommitmentPct'), { value: 20, isPublic: true })
  batch.set(db.collection('businessSettings').doc('announcementMessage'), { value: 'Free delivery on eligible animal purchases', isPublic: true })
  for (const cc of ['US', 'GB', 'DE', 'FR', 'ES', 'IT', 'NL', 'IE'])
    for (const catId of ['dogs', 'cats'])
      batch.set(db.collection('destinationCompliance').doc(`${cc}-${catId}`), {
        countryCode: cc, categoryId: catId, deliveryMethods: ['standard', 'express', 'pickup'], enabled: true,
      })

  await batch.commit()
  console.log(`Seeded ${cats.length} categories, ${breeds.length} breeds, ${animals.length} DEMO animals into ${projectId}${process.env.FIRESTORE_EMULATOR_HOST ? ' (emulator)' : ''}`)
}

main().catch((e) => { console.error(e); process.exit(1) })
