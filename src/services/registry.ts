import type { Animal } from '@/types'

// In-memory registry of animals fetched from the backend (or demo data).
// Lets the synchronous cart/wishlist store resolve animal codes to records.
const registry = new Map<string, Animal>()

export function registerAnimals(list: Animal[]) {
  list.forEach((a) => registry.set(a.id, a))
}

export function lookupAnimal(code: string): Animal | undefined {
  return registry.get(code)
}
