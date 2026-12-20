import {
  collection, getDocs, query, where, orderBy, limit as qlimit,
  type QueryConstraint,
} from 'firebase/firestore'
import { db } from '@/lib/firebase/firestore'
import { registerAnimals } from '@/services/registry'
import type { Animal, Breed, Category } from '@/types'

// Firestore stores money as integer minor units (cents) — see docs/FIRESTORE_SCHEMA.md.
interface AnimalDoc {
  animalCode: string
  name: string
  categoryId: string
  breedId: string
  breedSlug?: string
  breedName?: string
  categorySlug?: string
  dateOfBirth?: { seconds: number } | string
  gender?: 'male' | 'female'
  weightKg?: number
  colour?: string
  size?: Animal['sizeClass']
  description?: string
  priceCents: number
  originalPriceCents?: number | null
  currency: string
  status: 'available' | 'reserved' | 'sold' | 'unavailable' | 'draft' | 'archived'
  published: boolean
  featured: boolean
  bestseller: boolean
  isDemo?: boolean
  locationLabel?: string
  healthSummary?: string
  medicalVerificationStatus?: 'pending' | 'verified' | 'rejected'
  microchipped?: boolean
  vaccinated?: boolean
  primaryImage?: string
  createdAt?: { seconds: number }
}

function ageMonths(dob: AnimalDoc['dateOfBirth']): number {
  if (!dob) return 0
  const d = typeof dob === 'string' ? new Date(dob) : new Date(dob.seconds * 1000)
  const now = new Date()
  return Math.max(0, (now.getFullYear() - d.getFullYear()) * 12 + now.getMonth() - d.getMonth())
}

function docToAnimal(id: string, d: AnimalDoc, images?: string[]): Animal {
  return {
    id: d.animalCode,
    uuid: id,
    name: d.name,
    category: (d.categorySlug ?? d.categoryId) === 'cats' ? 'cat' : 'dog',
    breedSlug: d.breedSlug ?? '',
    breedName: d.breedName ?? 'Mixed',
    ageMonths: ageMonths(d.dateOfBirth),
    gender: d.gender ?? 'male',
    weightKg: d.weightKg ?? 0,
    colour: d.colour ?? '',
    sizeClass: d.size ?? 'medium',
    price: d.priceCents / 100,
    originalPrice: d.originalPriceCents ? d.originalPriceCents / 100 : undefined,
    status: d.status as Animal['status'],
    location: d.locationLabel ?? '',
    images: images?.length ? images : d.primaryImage ? [d.primaryImage] : ['/paw.svg'],
    description: d.description ?? '',
    healthSummary: d.healthSummary ?? '',
    vetVerified: d.medicalVerificationStatus === 'verified',
    microchipped: d.microchipped ?? false,
    vaccinated: d.vaccinated ?? false,
    featured: d.featured,
    bestseller: d.bestseller,
    listedAt: d.createdAt ? new Date(d.createdAt.seconds * 1000).toISOString().slice(0, 10) : '',
    isDemo: d.isDemo ?? false,
  }
}

export interface AnimalFilters {
  category?: Category
  breed?: string
  featured?: boolean
  bestseller?: boolean
  discounted?: boolean
  q?: string
  limit?: number
}

const PUBLIC_STATUSES = ['available', 'reserved', 'sold'] as const

export async function fetchAnimals(f: AnimalFilters = {}): Promise<Animal[]> {
  if (!db) return []
  const constraints: QueryConstraint[] = [
    where('published', '==', true),
    where('status', 'in', [...PUBLIC_STATUSES]),
  ]
  if (f.category) constraints.push(where('categorySlug', '==', f.category === 'dog' ? 'dogs' : 'cats'))
  if (f.breed) constraints.push(where('breedSlug', '==', f.breed))
  if (f.featured) constraints.push(where('featured', '==', true))
  if (f.bestseller) constraints.push(where('bestseller', '==', true))
  if (f.limit) constraints.push(qlimit(f.limit))
  constraints.push(orderBy('createdAt', 'desc'))

  const snap = await getDocs(query(collection(db, 'animals'), ...constraints))
  let list = snap.docs.map((d) => docToAnimal(d.id, d.data() as AnimalDoc))
  if (f.discounted) list = list.filter((a) => (a.originalPrice ?? 0) > a.price)
  if (f.q) {
    const term = f.q.toLowerCase()
    list = list.filter((a) =>
      [a.name, a.id, a.breedName].some((s) => s.toLowerCase().includes(term)))
  }
  registerAnimals(list)
  return list
}

export async function fetchAnimal(code: string): Promise<Animal | null> {
  if (!db) return null
  const snap = await getDocs(
    query(collection(db, 'animals'), where('animalCode', '==', code), where('published', '==', true), qlimit(1)),
  )
  if (snap.empty) return null
  const docSnap = snap.docs[0]
  const imgSnap = await getDocs(collection(db, 'animals', docSnap.id, 'images'))
  const images = imgSnap.docs
    .sort((a, b) => ((a.data().sortOrder ?? 0) - (b.data().sortOrder ?? 0)))
    .map((i) => i.data().url as string)
  const animal = docToAnimal(docSnap.id, docSnap.data() as AnimalDoc, images)
  registerAnimals([animal])
  return animal
}

interface BreedDoc {
  slug: string
  name: string
  origin?: string
  sizeClass?: Breed['sizeClass']
  temperament?: string[]
  imageUrl?: string
  categoryId: string
  categorySlug?: string
}

export async function fetchBreeds(): Promise<Breed[]> {
  if (!db) return []
  const snap = await getDocs(query(collection(db, 'breeds'), where('active', '==', true), orderBy('name')))
  return snap.docs.map((d) => {
    const b = d.data() as BreedDoc
    return {
      id: d.id,
      slug: b.slug,
      name: b.name,
      category: (b.categorySlug ?? b.categoryId) === 'cats' ? 'cat' : 'dog',
      image: b.imageUrl ?? '/paw.svg',
      origin: b.origin ?? '',
      sizeClass: b.sizeClass ?? 'medium',
      temperament: b.temperament ?? [],
    }
  })
}

export async function subscribeNewsletter(email: string): Promise<void> {
  if (!db) return
  const { addDoc, serverTimestamp } = await import('firebase/firestore')
  await addDoc(collection(db, 'newsletterSubscriptions'), {
    email: email.toLowerCase(),
    subscribedAt: serverTimestamp(),
  })
}
