import { describe, expect, it } from 'vitest'
import { ageLabel, discountPct, formatPrice } from './format'

describe('formatPrice', () => {
  it('formats USD', () => expect(formatPrice(1450)).toBe('$1,450.00'))
})

describe('ageLabel', () => {
  it('months under a year', () => expect(ageLabel(4)).toBe('4 months'))
  it('years', () => expect(ageLabel(24)).toBe('2 years'))
})

describe('discountPct', () => {
  it('computes percentage', () => expect(discountPct({ price: 1450, originalPrice: 1650 })).toBe(12))
  it('null without discount', () => expect(discountPct({ price: 100 })).toBeNull())
})
