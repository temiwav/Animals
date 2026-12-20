import { describe, it, expect } from 'vitest'
import { deliveryFeeCents, podSplit, DEFAULT_DELIVERY_FEES } from './pricing'
import { validateCheckout, EMPTY_CHECKOUT } from './checkout'
import { regionsFor, DESTINATIONS } from '@/data/countries'

describe('deliveryFeeCents', () => {
  it('computes fees from settings', () => {
    expect(deliveryFeeCents('standard')).toBe(4900)
    expect(deliveryFeeCents('express')).toBe(9800) // 2× standard
    expect(deliveryFeeCents('pickup')).toBe(0)
  })
  it('respects configured values', () => {
    const fees = { standardFeeCents: 3000, expressMultiplier: 2, pickupFeeCents: 500 }
    expect(deliveryFeeCents('express', fees)).toBe(6000)
    expect(deliveryFeeCents('pickup', fees)).toBe(500)
  })
  it('defaults export is sane', () => {
    expect(DEFAULT_DELIVERY_FEES.expressMultiplier).toBe(2)
  })
})

describe('podSplit', () => {
  it('splits commitment and balance', () => {
    const { commitmentCents, balanceCents } = podSplit(100000, 20)
    expect(commitmentCents).toBe(20000)
    expect(balanceCents).toBe(80000)
    expect(commitmentCents + balanceCents).toBe(100000)
  })
  it('rounds correctly', () => {
    const { commitmentCents } = podSplit(9999, 33)
    expect(commitmentCents).toBe(Math.round(9999 * 0.33))
  })
})

describe('countries/regions', () => {
  it('has US states and UK nations', () => {
    expect(regionsFor('US').length).toBeGreaterThan(40)
    expect(regionsFor('GB')).toContain('England')
  })
  it('returns empty list for EU countries (free-text region)', () => {
    expect(regionsFor('DE')).toEqual([])
  })
  it('covers the approved scope (US, UK, EU)', () => {
    const codes = DESTINATIONS.map((d) => d.code)
    expect(codes).toContain('US'); expect(codes).toContain('GB'); expect(codes).toContain('FR')
    expect(codes).not.toContain('NG'); expect(codes).not.toContain('AU')
  })
})

const validForm = {
  ...EMPTY_CHECKOUT,
  name: 'Jane Doe', email: 'jane@example.com', phone: '+1 555 000 0000',
  recipient: 'Jane Doe', country: 'GB', street: '1 High St', city: 'London', postal: 'SW1A 1AA',
}

describe('validateCheckout', () => {
  it('accepts a complete delivery order', () => {
    expect(validateCheckout(validForm, 'standard')).toEqual({})
  })
  it('skips address for pickup but still requires contact details', () => {
    expect(validateCheckout({ ...validForm, recipient: '', country: '', street: '', city: '', postal: '' }, 'pickup')).toEqual({})
    expect(validateCheckout({ ...EMPTY_CHECKOUT }, 'pickup')).toHaveProperty('name')
  })
  it('requires recipient/country/street/city/postal for delivery', () => {
    const errs = validateCheckout(EMPTY_CHECKOUT, 'standard')
    for (const k of ['name', 'email', 'phone', 'recipient', 'country', 'street', 'city', 'postal'])
      expect(errs).toHaveProperty(k)
  })
  it('rejects bad email and phone', () => {
    const errs = validateCheckout({ ...validForm, email: 'nope', phone: 'x' }, 'standard')
    expect(errs.email).toBeTruthy(); expect(errs.phone).toBeTruthy()
  })
})
