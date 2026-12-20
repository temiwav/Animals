import { useQuery } from '@tanstack/react-query'
import { isFirebaseConfigured } from '@/lib/firebase/config'
import { fetchAnimals, fetchAnimal, fetchBreeds, type AnimalFilters } from '@/services/catalogue'
import { animals as demoAnimals } from '@/data/animals'
import { breeds as demoBreeds } from '@/data/breeds'
import type { Animal, Breed } from '@/types'

/**
 * Catalogue hooks. When Firebase is configured they hit the live backend;
 * otherwise they serve the clearly-labelled Phase-1 demo dataset so the UI
 * remains usable. `isDemo` tells the UI which source is active.
 */

function applyFilters(list: Animal[], f: AnimalFilters): Animal[] {
  return list.filter((a) =>
    (!f.category || a.category === f.category) &&
    (!f.breed || a.breedSlug === f.breed) &&
    (!f.featured || a.featured) &&
    (!f.bestseller || a.bestseller) &&
    (!f.discounted || (a.originalPrice ?? 0) > a.price) &&
    (!f.q || [a.name, a.id, a.breedName].some((s) => s.toLowerCase().includes(f.q!.toLowerCase()))),
  ).slice(0, f.limit ?? list.length)
}

export function useAnimals(f: AnimalFilters = {}) {
  const query = useQuery({
    queryKey: ['animals', f],
    queryFn: () => fetchAnimals(f),
    enabled: isFirebaseConfigured,
    staleTime: 60_000,
  })
  if (!isFirebaseConfigured) {
    return { data: applyFilters(demoAnimals, f), isLoading: false, error: null, isDemo: true as const }
  }
  return { data: query.data ?? [], isLoading: query.isLoading, error: query.error, isDemo: false as const }
}

export function useAnimal(code: string | undefined) {
  const query = useQuery({
    queryKey: ['animal', code],
    queryFn: () => fetchAnimal(code!),
    enabled: isFirebaseConfigured && !!code,
    staleTime: 60_000,
  })
  if (!isFirebaseConfigured) {
    return { data: demoAnimals.find((a) => a.id === code) ?? null, isLoading: false, error: null, isDemo: true as const }
  }
  return { data: query.data ?? null, isLoading: query.isLoading, error: query.error, isDemo: false as const }
}

export function useBreeds(): { data: Breed[]; isLoading: boolean; error: unknown; isDemo: boolean } {
  const query = useQuery({
    queryKey: ['breeds'],
    queryFn: fetchBreeds,
    enabled: isFirebaseConfigured,
    staleTime: 5 * 60_000,
  })
  if (!isFirebaseConfigured) return { data: demoBreeds, isLoading: false, error: null, isDemo: true }
  return { data: query.data ?? [], isLoading: query.isLoading, error: query.error, isDemo: false }
}
