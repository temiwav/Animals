// Catalogue filter semantics — the DB query pre-filters published+public-status;
// these cover the client-side layer (species, breed, search, discount, limit).
import { describe, it, expect } from 'vitest'
import { applyFilters } from './useCatalogue'
import type { Animal } from '@/types'

const a = (over: Partial<Animal>): Animal => ({
  id: 'A-1', uuid: 'u', name: 'Rex', category: 'dog', breedSlug: 'labrador-retriever',
  breedName: 'Labrador Retriever', ageMonths: 6, gender: 'male', weightKg: 10,
  colour: 'gold', sizeClass: 'large', price: 500, status: 'available',
  location: '', images: [], description: '', healthSummary: '', vetVerified: false,
  microchipped: false, vaccinated: false, featured: false, bestseller: false,
  listedAt: '2026-01-01', isDemo: false, ...over,
})

const list = [
  a({ id: 'DOG-1', name: 'Rex', category: 'dog', breedSlug: 'labrador-retriever', breedName: 'Labrador Retriever', price: 500 }),
  a({ id: 'DOG-2', name: 'Buddy', category: 'dog', breedSlug: 'beagle', breedName: 'Beagle', price: 400, originalPrice: 550, featured: true }),
  a({ id: 'CAT-1', name: 'Rio', category: 'cat', breedSlug: 'persian', breedName: 'Persian', price: 700 }),
  a({ id: 'CAT-2', name: 'Luna', category: 'cat', breedSlug: 'bengal', breedName: 'Bengal', price: 900 }),
]

describe('applyFilters — storefront catalogue', () => {
  it('species filter isolates dogs and cats', () => {
    expect(applyFilters(list, { category: 'dog' }).map((x) => x.id)).toEqual(['DOG-1', 'DOG-2'])
    expect(applyFilters(list, { category: 'cat' }).map((x) => x.id)).toEqual(['CAT-1', 'CAT-2'])
  })

  it('breed filter matches breedSlug exactly', () => {
    expect(applyFilters(list, { breed: 'persian' }).map((x) => x.id)).toEqual(['CAT-1'])
    expect(applyFilters(list, { breed: 'beagle' }).map((x) => x.id)).toEqual(['DOG-2'])
  })

  it('search matches name, code or breed (case-insensitive)', () => {
    expect(applyFilters(list, { q: 'rio' }).map((x) => x.id)).toEqual(['CAT-1'])
    expect(applyFilters(list, { q: 'DOG-1' }).map((x) => x.id)).toEqual(['DOG-1'])
    expect(applyFilters(list, { q: 'Labrador' }).map((x) => x.id)).toEqual(['DOG-1'])
  })

  it('discounted filter = originalPrice strictly above price (Offers page)', () => {
    expect(applyFilters(list, { discounted: true }).map((x) => x.id)).toEqual(['DOG-2'])
  })

  it('featured flag and limit work', () => {
    expect(applyFilters(list, { featured: true }).map((x) => x.id)).toEqual(['DOG-2'])
    expect(applyFilters(list, { limit: 2 })).toHaveLength(2)
  })

  it('combined filters compose', () => {
    expect(applyFilters(list, { category: 'cat', q: 'luna' }).map((x) => x.id)).toEqual(['CAT-2'])
    expect(applyFilters(list, { category: 'dog', breed: 'persian' })).toEqual([])
  })
})
