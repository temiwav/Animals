import { supabase } from '@/lib/supabase'
import { registerAnimals } from '@/services/registry'
import type { Animal, Breed, Category } from '@/types'

// Row shape of the `animal_listings` view (see supabase/migrations).
interface ListingRow {
  id: string
  animal_code: string
  name: string
  price: number
  original_price: number | null
  status: 'available' | 'reserved' | 'sold'
  is_featured: boolean
  is_bestseller: boolean
  location_label: string | null
  health_summary: string | null
  gender: 'male' | 'female' | null
  weight_kg: number | null
  colour: string | null
  size_class: Animal['sizeClass'] | null
  age_months: number | null
  medical_status: 'pending' | 'verified' | 'rejected'
  microchipped: boolean
  vaccinated: boolean
  description: string | null
  category_slug: string
  breed_slug: string | null
  breed_name: string | null
  breed_origin: string | null
  primary_image: string | null
  listed_at: string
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

function rowToAnimal(r: ListingRow, images?: string[]): Animal {
  return {
    id: r.animal_code,
    uuid: r.id,
    name: r.name,
    category: r.category_slug === 'cats' ? 'cat' : 'dog',
    breedSlug: r.breed_slug ?? '',
    breedName: r.breed_name ?? 'Mixed',
    ageMonths: r.age_months ?? 0,
    gender: r.gender ?? 'male',
    weightKg: r.weight_kg ?? 0,
    colour: r.colour ?? '',
    sizeClass: r.size_class ?? 'medium',
    price: r.price,
    originalPrice: r.original_price ?? undefined,
    status: r.status,
    location: r.location_label ?? '',
    images: images?.length ? images : r.primary_image ? [r.primary_image] : ['/paw.svg'],
    description: r.description ?? '',
    healthSummary: r.health_summary ?? '',
    vetVerified: r.medical_status === 'verified',
    microchipped: r.microchipped,
    vaccinated: r.vaccinated,
    featured: r.is_featured,
    bestseller: r.is_bestseller,
    listedAt: r.listed_at,
  }
}

export async function fetchAnimals(f: AnimalFilters = {}): Promise<Animal[]> {
  if (!supabase) return []
  let q = supabase.from('animal_listings').select('*')
  if (f.category) q = q.eq('category_slug', f.category === 'dog' ? 'dogs' : 'cats')
  if (f.breed) q = q.eq('breed_slug', f.breed)
  if (f.featured) q = q.eq('is_featured', true)
  if (f.bestseller) q = q.eq('is_bestseller', true)
  if (f.discounted) q = q.gt('original_price', 0).filter('original_price', 'gt', 'price')
  if (f.q) q = q.or(`name.ilike.%${f.q}%,animal_code.ilike.%${f.q}%,breed_name.ilike.%${f.q}%`)
  if (f.limit) q = q.limit(f.limit)
  const { data, error } = await q.order('listed_at', { ascending: false })
  if (error) throw error
  const list = (data as ListingRow[]).map((r) => rowToAnimal(r))
  registerAnimals(list)
  return list
}

export async function fetchAnimal(code: string): Promise<Animal | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('animal_listings')
    .select('*')
    .eq('animal_code', code)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const { data: imgs } = await supabase
    .from('animal_images')
    .select('url')
    .eq('animal_id', (data as ListingRow).id)
    .order('is_primary', { ascending: false })
    .order('sort_order')
  const animal = rowToAnimal(data as ListingRow, (imgs ?? []).map((i) => i.url))
  registerAnimals([animal])
  return animal
}

interface BreedRow {
  id: string
  slug: string
  name: string
  origin: string | null
  size_class: Breed['sizeClass'] | null
  temperament: string[] | null
  image_url: string | null
  animal_categories: { slug: string } | null
}

export async function fetchBreeds(): Promise<Breed[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('breeds')
    .select('id, slug, name, origin, size_class, temperament, image_url, animal_categories(slug)')
    .eq('is_active', true)
    .order('name')
  if (error) throw error
  return (data as unknown as BreedRow[]).map((b) => ({
    id: b.id,
    slug: b.slug,
    name: b.name,
    category: b.animal_categories?.slug === 'cats' ? 'cat' : 'dog',
    image: b.image_url ?? '/paw.svg',
    origin: b.origin ?? '',
    sizeClass: b.size_class ?? 'medium',
    temperament: b.temperament ?? [],
  }))
}

export async function subscribeNewsletter(email: string): Promise<void> {
  if (!supabase) return
  const { error } = await supabase.from('newsletter_subscriptions').insert({ email })
  if (error && error.code !== '23505') throw error // ignore duplicate email
}
