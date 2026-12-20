import type { Breed } from '@/types'

// Phase-1 demonstration catalogue data (not production inventory).
export const breeds: Breed[] = [
  { id: 'b-golden', slug: 'golden-retriever', name: 'Golden Retriever', category: 'dog', image: '/images/dog-retriever-golden.jpg', origin: 'Scotland', sizeClass: 'large', temperament: ['Friendly', 'Intelligent', 'Devoted'] },
  { id: 'b-gsd', slug: 'german-shepherd', name: 'German Shepherd', category: 'dog', image: '/images/dog-german-shepherd.jpg', origin: 'Germany', sizeClass: 'large', temperament: ['Confident', 'Loyal', 'Courageous'] },
  { id: 'b-frenchie', slug: 'french-bulldog', name: 'French Bulldog', category: 'dog', image: '/images/dog-bulldog-french.jpg', origin: 'France', sizeClass: 'small', temperament: ['Playful', 'Adaptable', 'Smart'] },
  { id: 'b-lab', slug: 'labrador-retriever', name: 'Labrador Retriever', category: 'dog', image: '/images/dog-labrador.jpg', origin: 'Canada', sizeClass: 'large', temperament: ['Outgoing', 'Gentle', 'Agile'] },
  { id: 'b-husky', slug: 'siberian-husky', name: 'Siberian Husky', category: 'dog', image: '/images/dog-husky.jpg', origin: 'Siberia', sizeClass: 'large', temperament: ['Energetic', 'Mischievous', 'Loyal'] },
  { id: 'b-beagle', slug: 'beagle', name: 'Beagle', category: 'dog', image: '/images/dog-beagle.jpg', origin: 'England', sizeClass: 'medium', temperament: ['Merry', 'Curious', 'Friendly'] },
  { id: 'b-dachshund', slug: 'dachshund', name: 'Dachshund', category: 'dog', image: '/images/dog-dachshund.jpg', origin: 'Germany', sizeClass: 'small', temperament: ['Clever', 'Lively', 'Devoted'] },
  { id: 'b-poodle', slug: 'poodle', name: 'Poodle', category: 'dog', image: '/images/dog-poodle-standard.jpg', origin: 'Germany', sizeClass: 'medium', temperament: ['Proud', 'Active', 'Very smart'] },
  { id: 'b-shihtzu', slug: 'shih-tzu', name: 'Shih Tzu', category: 'dog', image: '/images/dog-shihtzu.jpg', origin: 'Tibet', sizeClass: 'small', temperament: ['Affectionate', 'Playful', 'Outgoing'] },
  { id: 'b-rott', slug: 'rottweiler', name: 'Rottweiler', category: 'dog', image: '/images/dog-rottweiler.jpg', origin: 'Germany', sizeClass: 'giant', temperament: ['Loyal', 'Confident', 'Guardian'] },
  { id: 'b-persian', slug: 'persian', name: 'Persian', category: 'cat', image: '/images/cat-persian.jpg', origin: 'Iran', sizeClass: 'medium', temperament: ['Calm', 'Sweet', 'Quiet'] },
  { id: 'b-bsh', slug: 'british-shorthair', name: 'British Shorthair', category: 'cat', image: '/images/cat-british-shorthair.jpg', origin: 'United Kingdom', sizeClass: 'medium', temperament: ['Easygoing', 'Calm', 'Loyal'] },
  { id: 'b-mcoon', slug: 'maine-coon', name: 'Maine Coon', category: 'cat', image: '/images/cat-maine-coon.jpg', origin: 'United States', sizeClass: 'large', temperament: ['Gentle', 'Sociable', 'Playful'] },
  { id: 'b-siamese', slug: 'siamese', name: 'Siamese', category: 'cat', image: '/images/cat-siamese.jpg', origin: 'Thailand', sizeClass: 'medium', temperament: ['Vocal', 'Affectionate', 'Social'] },
  { id: 'b-bengal', slug: 'bengal', name: 'Bengal', category: 'cat', image: '/images/cat-bengal.jpg', origin: 'United States', sizeClass: 'medium', temperament: ['Active', 'Curious', 'Athletic'] },
  { id: 'b-ragdoll', slug: 'ragdoll', name: 'Ragdoll', category: 'cat', image: '/images/cat-ragdoll.jpg', origin: 'United States', sizeClass: 'large', temperament: ['Relaxed', 'Gentle', 'Devoted'] },
  { id: 'b-sfold', slug: 'scottish-fold', name: 'Scottish Fold', category: 'cat', image: '/images/cat-scottish-fold.jpg', origin: 'Scotland', sizeClass: 'small', temperament: ['Sweet', 'Soft-spoken', 'Adaptable'] },
  { id: 'b-sphynx', slug: 'sphynx', name: 'Sphynx', category: 'cat', image: '/images/cat-sphynx.jpg', origin: 'Canada', sizeClass: 'medium', temperament: ['Energetic', 'Loving', 'Curious'] },
  { id: 'b-rblue', slug: 'russian-blue', name: 'Russian Blue', category: 'cat', image: '/images/cat-russian-blue.jpg', origin: 'Russia', sizeClass: 'medium', temperament: ['Gentle', 'Reserved', 'Loyal'] },
  { id: 'b-aby', slug: 'abyssinian', name: 'Abyssinian', category: 'cat', image: '/images/cat-abyssinian.jpg', origin: 'Ethiopia', sizeClass: 'medium', temperament: ['Active', 'Curious', 'Playful'] },
]

export const dogBreeds = breeds.filter((b) => b.category === 'dog')
export const catBreeds = breeds.filter((b) => b.category === 'cat')
export const breedBySlug = (slug: string) => breeds.find((b) => b.slug === slug)
