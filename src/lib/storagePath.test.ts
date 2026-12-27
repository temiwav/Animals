import { describe, it, expect } from 'vitest'
import { slugPart, animalImagePath, animalImagePublicUrl } from './storagePath'

describe('slugPart', () => {
  it('lowercases and hyphenates', () => {
    expect(slugPart('German Shepherd')).toBe('german-shepherd')
    expect(slugPart('British  Shorthair!')).toBe('british-shorthair')
  })
  it('strips special/unicode chars safely', () => {
    expect(slugPart('Côte d’Or')).toBe('cote-d-or')
    expect(slugPart('__weird__name??')).toBe('weird-name')
    expect(slugPart('')).toBe('unknown')
    expect(slugPart(null)).toBe('unknown')
  })
})

describe('animalImagePath', () => {
  const base = { animalType: 'dog', breedSlug: 'german-shepherd', animalName: 'Max' }

  it('builds species/breed/name structure', () => {
    expect(animalImagePath({ ...base, filename: 'hero.jpg', unique: 'abc123' }))
      .toBe('dogs/german-shepherd/max/abc123-hero.jpg')
    expect(animalImagePath({ animalType: 'cat', breedSlug: 'persian', animalName: 'Luna', filename: 'a.png', unique: 'x1' }))
      .toBe('cats/persian/luna/x1-a.png')
  })

  it('sanitizes unsafe names', () => {
    const p = animalImagePath({ animalType: 'Dog!', breedSlug: 'Golden Retriever', animalName: 'Mr. Buddy', filename: 'pic 1.jpeg', unique: 'u' })
    expect(p).toBe('dogs/golden-retriever/mr-buddy/u-pic-1.jpg')
    expect(p).not.toMatch(/[A-Z ]/)
  })

  it('normalizes jpeg→jpg and rejects untrusted extensions', () => {
    expect(animalImagePath({ ...base, filename: 'x.jpeg', unique: 'u' })).toMatch(/\.jpg$/)
    expect(animalImagePath({ ...base, filename: 'evil.svg', contentType: 'image/jpeg', unique: 'u' })).toMatch(/\.jpg$/)
    expect(animalImagePath({ ...base, filename: 'evil.exe', unique: 'u' })).toMatch(/\.jpg$/)
  })

  it('falls back for missing fields', () => {
    const p = animalImagePath({ unique: 'u' })
    expect(p).toMatch(/^animals\/unclassified\/unnamed\/u-/)
  })

  it('unique segment prevents collisions', () => {
    const a = animalImagePath(base)
    const b = animalImagePath(base)
    expect(a).not.toBe(b)
    expect(a.split('/').slice(0, 3)).toEqual(b.split('/').slice(0, 3))
  })
})

describe('animalImagePublicUrl', () => {
  it('builds the public object URL', () => {
    expect(animalImagePublicUrl('https://x.supabase.co/', 'dogs/a/b/c.jpg'))
      .toBe('https://x.supabase.co/storage/v1/object/public/animal-images/dogs/a/b/c.jpg')
  })
})
