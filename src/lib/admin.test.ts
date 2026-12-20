import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { validateImageFile, inventoryFor } from '@/services/images'
import { IMAGE_INVENTORY } from '@/data/imageInventory'
import { animals } from '@/data/animals'

const file = (name: string, type: string, size: number) =>
  new File([new Uint8Array(size)], name, { type })

describe('image upload validation', () => {
  it('accepts jpeg/png/webp under 8MB', () => {
    expect(validateImageFile(file('a.jpg', 'image/jpeg', 1_000))).toBeNull()
    expect(validateImageFile(file('a.png', 'image/png', 5_000_000))).toBeNull()
    expect(validateImageFile(file('a.webp', 'image/webp', 1))).toBeNull()
  })
  it('rejects other types and oversize', () => {
    expect(validateImageFile(file('a.gif', 'image/gif', 100))).toMatch(/JPEG, PNG or WebP/)
    expect(validateImageFile(file('a.svg', 'image/svg+xml', 10))).toBeTruthy()
    expect(validateImageFile(file('a.jpg', 'image/jpeg', 9 * 1024 * 1024))).toMatch(/8 MB/)
  })
})

describe('image inventory', () => {
  it('has ≥20 unique images, 10+ per species, all files present', () => {
    expect(IMAGE_INVENTORY.length).toBeGreaterThanOrEqual(20)
    const paths = new Set(IMAGE_INVENTORY.map((i) => i.path))
    expect(paths.size).toBe(IMAGE_INVENTORY.length)
    expect(IMAGE_INVENTORY.filter((i) => i.animalType === 'dog').length).toBeGreaterThanOrEqual(10)
    expect(IMAGE_INVENTORY.filter((i) => i.animalType === 'cat').length).toBeGreaterThanOrEqual(10)
    for (const i of IMAGE_INVENTORY) {
      expect(existsSync(join('public', i.path)), i.path).toBe(true)
    }
  })
  it('every demo animal references an existing image', () => {
    for (const a of animals) {
      for (const img of a.images) {
        expect(existsSync(join('public', img)), `${a.id} → ${img}`).toBe(true)
      }
    }
  })
  it('demo animals are correctly categorised and flagged', () => {
    expect(animals.filter((a) => a.category === 'dog').length).toBeGreaterThanOrEqual(10)
    expect(animals.filter((a) => a.category === 'cat').length).toBeGreaterThanOrEqual(10)
    expect(animals.every((a) => a.isDemo === true && a.vetVerified === false)).toBe(true)
  })
  it('inventory filter by species/breed', () => {
    expect(inventoryFor('cat').every((i) => i.animalType === 'cat')).toBe(true)
    expect(inventoryFor('cat', 'bengal').map((i) => i.filename)).toEqual(['cat-bengal.jpg'])
  })
})
