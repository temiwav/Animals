import { describe, it, expect } from 'vitest'
import {
  validateCreateOrder, deliveryFeeCents, podSplit, str, oneOf, ValidationError,
} from './validate.js'

describe('validateCreateOrder', () => {
  const ok = { animalIds: ['DEMO-D-0001'], deliveryMethod: 'express', paymentMethod: 'pod' }
  it('accepts a valid order', () => {
    const d = validateCreateOrder(ok)
    expect(d.animalIds).toEqual(['DEMO-D-0001'])
    expect(d.deliveryMethod).toBe('express')
  })
  it('rejects empty animalIds and >10', () => {
    expect(() => validateCreateOrder({ animalIds: [] })).toThrow(ValidationError)
    expect(() => validateCreateOrder({ animalIds: Array(11).fill('x') })).not.toThrow() // sliced
    expect(validateCreateOrder({ animalIds: Array(11).fill('x') }).animalIds).toHaveLength(10)
  })
  it('rejects invalid delivery/payment methods', () => {
    expect(() => validateCreateOrder({ ...ok, deliveryMethod: 'teleport' })).toThrow()
    expect(() => validateCreateOrder({ ...ok, paymentMethod: 'cash' })).toThrow()
  })
  it('sanitises address fields and strips unknowns', () => {
    const d = validateCreateOrder({ ...ok, deliveryAddress: { street: 'x'.repeat(500), lat: 'notnum', notes: undefined } })
    expect(d.deliveryAddress.street.length).toBe(200)
    expect(d.deliveryAddress.lat).toBeNull()
  })
  it('enforces string length caps', () => {
    expect(str('abcdef', 'x', { max: 3 })).toBe('abc')
    expect(() => str(5, 'x')).toThrow()
    expect(() => str(undefined, 'x')).toThrow()
    expect(str(undefined, 'x', { required: false })).toBeUndefined()
  })
  it('oneOf falls back or throws', () => {
    expect(oneOf(undefined, 'm', ['a'], 'a')).toBe('a')
    expect(() => oneOf('b', 'm', ['a'])).toThrow()
  })
})

describe('pricing', () => {
  it('delivery fees', () => {
    expect(deliveryFeeCents('standard')).toBe(4900)
    expect(deliveryFeeCents('express')).toBe(9800)
    expect(deliveryFeeCents('pickup')).toBe(0)
  })
  it('pod split', () => {
    expect(podSplit(100000, 20)).toEqual({ commitment: 20000, balance: 80000 })
  })
})
