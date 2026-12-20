import type { Animal } from '@/types'

// ---------------------------------------------------------------
// PHASE-1 DEMONSTRATION DATA.
// These records exist only to power the storefront UI. They are NOT
// production inventory and carry no real veterinary verification.
// Replaced by Firestore-backed queries in Phase 2 (Firebase migration).
// ---------------------------------------------------------------

const rec = (
  id: string,
  name: string,
  breedSlug: string,
  breedName: string,
  image: string,
  extra: Partial<Animal> = {},
): Animal => ({
  id,
  name,
  category: id.includes('-C-') ? 'cat' : 'dog',
  breedSlug,
  breedName,
  images: [image],
  status: 'available',
  // Demo records are NEVER presented as medically verified.
  vetVerified: false,
  isDemo: true,
  microchipped: true,
  vaccinated: true,
  sizeClass: 'medium',
  location: 'Manchester, UK',
  description: '',
  healthSummary: '',
  listedAt: '2026-11-01',
  ageMonths: 4,
  gender: 'male',
  weightKg: 6,
  colour: '',
  price: 0,
  ...extra,
})

export const animals: Animal[] = [
  rec('PM-D-0001', 'Bailey', 'golden-retriever', 'Golden Retriever', '/images/dog-retriever-golden.jpg', {
    ageMonths: 3, gender: 'male', weightKg: 7.2, colour: 'Golden', sizeClass: 'large',
    price: 1450, originalPrice: 1650, featured: true, bestseller: true,
    images: ['/images/dog-retriever-golden.jpg', '/images/dog-retriever-golden-2.jpg', '/images/dog-retriever-golden-3.jpg'],
    description: 'Bailey is a confident, people-oriented Golden Retriever puppy from health-tested parents. Raised in a family home and well socialised with children and other dogs.',
    healthSummary: 'First vaccination course complete, microchipped, vet examined — fit for rehoming.',
    listedAt: '2026-12-01',
  }),
  rec('PM-D-0002', 'Luna', 'golden-retriever', 'Golden Retriever', '/images/dog-retriever-golden-2.jpg', {
    ageMonths: 4, gender: 'female', weightKg: 8.1, colour: 'Light golden', sizeClass: 'large',
    price: 1500, bestseller: true,
    description: 'Luna is a gentle, affectionate Golden Retriever pup who loves carrying soft toys around the house.',
    healthSummary: 'Vaccinations up to date, microchipped, recent veterinary examination on file.',
    listedAt: '2026-11-20',
  }),
  rec('PM-D-0003', 'Rex', 'german-shepherd', 'German Shepherd', '/images/dog-german-shepherd.jpg', {
    ageMonths: 5, gender: 'male', weightKg: 14.5, colour: 'Black & tan', sizeClass: 'large',
    price: 1800, originalPrice: 2100, featured: true, bestseller: true,
    description: 'Rex is an alert, confident German Shepherd puppy with excellent structure and a steady temperament — parents hip-scored.',
    healthSummary: 'Full vaccination course started, microchipped, vet examined.',
    listedAt: '2026-11-15',
  }),
  rec('PM-D-0004', 'Coco', 'french-bulldog', 'French Bulldog', '/images/dog-bulldog-french.jpg', {
    ageMonths: 4, gender: 'female', weightKg: 5.4, colour: 'Fawn', sizeClass: 'small',
    price: 2400, bestseller: true, location: 'London, UK',
    description: 'Coco is a cheerful French Bulldog puppy with a lovely, even temperament. Ideally suited to apartment living.',
    healthSummary: 'Vaccinated, microchipped, breathing assessment normal.',
    listedAt: '2026-12-05',
  }),
  rec('PM-D-0005', 'Max', 'labrador-retriever', 'Labrador Retriever', '/images/dog-labrador.jpg', {
    ageMonths: 3, gender: 'male', weightKg: 6.8, colour: 'Chocolate', sizeClass: 'large',
    price: 1250, originalPrice: 1400, featured: true,
    description: 'Max is a bouncy, food-motivated Labrador pup — a great candidate for training and an active family.',
    healthSummary: 'First vaccinations done, microchipped.',
    listedAt: '2026-11-28',
  }),
  rec('PM-D-0006', 'Nova', 'siberian-husky', 'Siberian Husky', '/images/dog-husky.jpg', {
    ageMonths: 6, gender: 'female', weightKg: 12.3, colour: 'Grey & white', sizeClass: 'large',
    price: 1600, status: 'reserved',
    description: 'Nova is a striking, energetic Husky who needs an experienced, active home with secure outdoor space.',
    healthSummary: 'Fully vaccinated, microchipped, vet examined.',
    listedAt: '2026-10-30',
  }),
  rec('PM-D-0007', 'Buddy', 'beagle', 'Beagle', '/images/dog-beagle.jpg', {
    ageMonths: 4, gender: 'male', weightKg: 5.9, colour: 'Tricolour', sizeClass: 'medium',
    price: 950,
    description: 'Buddy is a merry, nose-led Beagle puppy who adores following scents and cuddles alike.',
    healthSummary: 'Vaccinated, microchipped.',
    listedAt: '2026-12-02',
  }),
  rec('PM-D-0008', 'Daisy', 'dachshund', 'Dachshund', '/images/dog-dachshund.jpg', {
    ageMonths: 5, gender: 'female', weightKg: 4.2, colour: 'Red', sizeClass: 'small',
    price: 1100, originalPrice: 1250,
    description: 'Daisy is a sweet, lively miniature Dachshund with a bold little personality.',
    healthSummary: 'Vaccinated, microchipped, spinal screening noted.',
    listedAt: '2026-11-10',
  }),
  rec('PM-D-0009', 'Teddy', 'poodle', 'Poodle', '/images/dog-poodle-standard.jpg', {
    ageMonths: 4, gender: 'male', weightKg: 6.4, colour: 'Apricot', sizeClass: 'medium',
    price: 1350,
    description: 'Teddy is a bright, hypoallergenic-coat Standard Poodle puppy — quick to learn and easy to live with.',
    healthSummary: 'Vaccinated, microchipped, vet checked.',
    listedAt: '2026-11-25',
  }),
  rec('PM-D-0010', 'Milo', 'shih-tzu', 'Shih Tzu', '/images/dog-shihtzu.jpg', {
    ageMonths: 3, gender: 'male', weightKg: 2.8, colour: 'Gold & white', sizeClass: 'small',
    price: 1050,
    description: 'Milo is an affectionate Shih Tzu pup — calm indoors and playful in short bursts.',
    healthSummary: 'First vaccinations complete, microchipped.',
    listedAt: '2026-12-08',
  }),
  rec('PM-D-0011', 'Rocky', 'rottweiler', 'Rottweiler', '/images/dog-rottweiler.jpg', {
    ageMonths: 5, gender: 'male', weightKg: 15.2, colour: 'Black & mahog.', sizeClass: 'giant',
    price: 1700, status: 'sold',
    description: 'Rocky is a confident, well-socialised Rottweiler pup from health-tested lines. Suited to experienced owners.',
    healthSummary: 'Vaccinated, microchipped, vet examined.',
    listedAt: '2026-10-12',
  }),
  rec('PM-C-0001', 'Cleo', 'persian', 'Persian', '/images/cat-persian.jpg', {
    category: 'cat', ageMonths: 4, gender: 'female', weightKg: 2.1, colour: 'Cream', sizeClass: 'small',
    price: 1200, originalPrice: 1450, featured: true, bestseller: true,
    description: 'Cleo is a serene, doll-faced Persian kitten with a luxurious coat and a gentle nature.',
    healthSummary: 'Vaccinated, microchipped, vet examined.',
    listedAt: '2026-11-18',
  }),
  rec('PM-C-0002', 'Oliver', 'british-shorthair', 'British Shorthair', '/images/cat-british-shorthair.jpg', {
    category: 'cat', ageMonths: 3, gender: 'male', weightKg: 1.8, colour: 'Blue', sizeClass: 'medium',
    price: 1350, bestseller: true,
    description: 'Oliver is a plush-coated British Shorthair kitten — calm, sturdy and quietly affectionate.',
    healthSummary: 'First vaccinations complete, microchipped.',
    listedAt: '2026-12-03',
  }),
  rec('PM-C-0003', 'Moose', 'maine-coon', 'Maine Coon', '/images/cat-maine-coon.jpg', {
    category: 'cat', ageMonths: 5, gender: 'male', weightKg: 3.9, colour: 'Brown tabby', sizeClass: 'large',
    price: 1500, originalPrice: 1700, featured: true,
    description: 'Moose is a sociable Maine Coon kitten already showing the breed’s signature size and tufted ears.',
    healthSummary: 'Vaccinated, microchipped, HCM screening on parents.',
    listedAt: '2026-11-22',
  }),
  rec('PM-C-0004', 'Suki', 'siamese', 'Siamese', '/images/cat-siamese.jpg', {
    category: 'cat', ageMonths: 4, gender: 'female', weightKg: 1.9, colour: 'Seal point', sizeClass: 'medium',
    price: 1100,
    description: 'Suki is a chatty, people-focused Siamese kitten who follows her humans from room to room.',
    healthSummary: 'Vaccinated, microchipped.',
    listedAt: '2026-12-06',
  }),
  rec('PM-C-0005', 'Zara', 'bengal', 'Bengal', '/images/cat-bengal.jpg', {
    category: 'cat', ageMonths: 6, gender: 'female', weightKg: 3.1, colour: 'Rosetted', sizeClass: 'medium',
    price: 2100, status: 'reserved',
    description: 'Zara is a glitter-coated Bengal kitten — athletic, clever and happiest with interactive play.',
    healthSummary: 'Fully vaccinated, microchipped, vet examined.',
    listedAt: '2026-10-25',
  }),
  rec('PM-C-0006', 'Willow', 'ragdoll', 'Ragdoll', '/images/cat-ragdoll.jpg', {
    category: 'cat', ageMonths: 3, gender: 'female', weightKg: 1.6, colour: 'Blue bicolour', sizeClass: 'large',
    price: 1400, originalPrice: 1550,
    description: 'Willow is a floppy, trusting Ragdoll kitten who melts into every cuddle.',
    healthSummary: 'First vaccinations complete, microchipped.',
    listedAt: '2026-12-04',
  }),
  rec('PM-C-0007', 'Fergus', 'scottish-fold', 'Scottish Fold', '/images/cat-scottish-fold.jpg', {
    category: 'cat', ageMonths: 5, gender: 'male', weightKg: 2.7, colour: 'Grey', sizeClass: 'small',
    price: 1600, vetVerified: false,
    description: 'Fergus is a sweet Scottish Fold kitten. Note: fold kittens receive additional orthopaedic screening before sale.',
    healthSummary: 'Vaccinated; specialist orthopaedic review scheduled.',
    listedAt: '2026-11-05',
  }),
  rec('PM-C-0008', 'Pixel', 'sphynx', 'Sphynx', '/images/cat-sphynx.jpg', {
    category: 'cat', ageMonths: 4, gender: 'female', weightKg: 1.4, colour: 'Pink', sizeClass: 'medium',
    price: 1900,
    description: 'Pixel is a warm, wrinkly Sphynx kitten — energetic, dog-like in devotion, and strictly an indoor companion.',
    healthSummary: 'Vaccinated, microchipped, skin-care guidance included.',
    listedAt: '2026-11-29',
  }),
  rec('PM-C-0009', 'Storm', 'russian-blue', 'Russian Blue', '/images/cat-russian-blue.jpg', {
    category: 'cat', ageMonths: 4, gender: 'male', weightKg: 1.9, colour: 'Blue', sizeClass: 'medium',
    price: 1250,
    description: 'Storm is a plush, silver-tipped Russian Blue kitten — quietly devoted and happiest in a calm home.',
    healthSummary: 'Vaccinated, microchipped.',
    listedAt: '2026-12-10',
  }),
  rec('PM-C-0010', 'Amber', 'abyssinian', 'Abyssinian', '/images/cat-abyssinian.jpg', {
    category: 'cat', ageMonths: 5, gender: 'female', weightKg: 2.0, colour: 'Ruddy', sizeClass: 'medium',
    price: 1450, originalPrice: 1600,
    description: 'Amber is a bright, ticked Abyssinian kitten — endlessly curious and always in motion.',
    healthSummary: 'Vaccinated, microchipped, vet examined.',
    listedAt: '2026-12-09',
  }),
]

export const animalById = (id: string) => animals.find((a) => a.id === id)
export const featuredAnimals = animals.filter((a) => a.featured)
export const bestsellerAnimals = animals.filter((a) => a.bestseller)
export const discountedAnimals = animals.filter((a) => a.originalPrice && a.originalPrice > a.price)
