import { supabase } from '@/lib/supabase'
import { registerAnimals } from '@/services/registry'
import type { Animal, Breed, Category } from '@/types'

// Postgres stores money as integer minor units (cents) — see docs/FIRESTORE_SCHEMA.md.
interface AnimalRow {
  id: string
  animalCode: string
  name: string
  categoryId?: string
  breedId?: string
  breedSlug?: string
  breedName?: string
  categorySlug?: string
  dateOfBirth?: string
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
  createdAt?: string
}

function ageMonths(dob?: string): number {
  if (!dob) return 0
  const d = new Date(dob)
  const now = new Date()
  return Math.max(0, (now.getFullYear() - d.getFullYear()) * 12 + now.getMonth() - d.getMonth())
}

function rowToAnimal(r: AnimalRow, images?: string[]): Animal {
  return {
    id: r.animalCode,
    uuid: r.id,
    name: r.name,
    category: (r.categorySlug ?? r.categoryId) === 'cats' ? 'cat' : 'dog',
    breedSlug: r.breedSlug ?? '',
    breedName: r.breedName ?? 'Mixed',
    ageMonths: ageMonths(r.dateOfBirth),
    gender: r.gender ?? 'male',
    weightKg: Number(r.weightKg ?? 0),
    colour: r.colour ?? '',
    sizeClass: r.size ?? 'medium',
    price: r.priceCents / 100,
    originalPrice: r.originalPriceCents ? r.originalPriceCents / 100 : undefined,
    status: r.status as Animal['status'],
    location: r.locationLabel ?? '',
    images: images?.length ? images : r.primaryImage ? [r.primaryImage] : ['/paw.svg'],
    // Bundled stock (/images/*) and the paw.svg fallback are representative —
    // only real per-animal photos (uploaded storage URLs, owner archives) are not.
    representativeImage: (images?.length ? images : r.primaryImage ? [r.primaryImage] : ['/paw.svg'])
      .every((u) => !u || u === '/paw.svg' || u.startsWith('/images/')),
    description: r.description ?? '',
    healthSummary: r.healthSummary ?? '',
    vetVerified: r.medicalVerificationStatus === 'verified',
    microchipped: r.microchipped ?? false,
    vaccinated: r.vaccinated ?? false,
    featured: r.featured,
    bestseller: r.bestseller,
    listedAt: r.createdAt ? r.createdAt.slice(0, 10) : '',
    isDemo: r.isDemo ?? false,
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
  if (!supabase) return []
  let q = supabase.from('animals').select('*')
    .eq('published', true)
    .in('status', [...PUBLIC_STATUSES])
    .order('createdAt', { ascending: false })
  if (f.category) q = q.eq('categorySlug', f.category === 'dog' ? 'dogs' : 'cats')
  if (f.breed) q = q.eq('breedSlug', f.breed)
  if (f.featured) q = q.eq('featured', true)
  if (f.bestseller) q = q.eq('bestseller', true)
  if (f.limit) q = q.limit(f.limit)

  const { data } = await q
  let list = (data ?? []).map((r) => rowToAnimal(r as AnimalRow))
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
  if (!supabase) return null
  const { data: row } = await supabase.from('animals').select('*')
    .eq('animalCode', code).eq('published', true).maybeSingle()
  if (!row) return null
  const { data: imgs } = await supabase.from('animal_images').select('url,sortOrder')
    .eq('animalId', row.id).order('sortOrder')
  const images = (imgs ?? []).map((i) => i.url as string)
  const animal = rowToAnimal(row as AnimalRow, images)
  registerAnimals([animal])
  return animal
}

interface BreedRow {
  id: string
  slug: string
  name: string
  origin?: string
  sizeClass?: Breed['sizeClass']
  temperament?: string[]
  imageUrl?: string
  categoryId?: string
  categorySlug?: string
}

export async function fetchBreeds(): Promise<Breed[]> {
  if (!supabase) return []
  const { data } = await supabase.from('breeds').select('*').eq('active', true).order('name')
  return (data ?? []).map((b) => {
    const r = b as BreedRow
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      category: (r.categorySlug ?? r.categoryId) === 'cats' ? 'cat' : 'dog',
      image: r.imageUrl ?? '/paw.svg',
      origin: r.origin ?? '',
      sizeClass: r.sizeClass ?? 'medium',
      temperament: r.temperament ?? [],
    }
  })
}

export async function subscribeNewsletter(email: string): Promise<void> {
  if (!supabase) return
  await supabase.from('newsletter_subscriptions')
    .upsert({ email: email.toLowerCase() }, { onConflict: 'email' })
}
