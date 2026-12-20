// Pure request validators — unit-testable without a Worker runtime.

export class ValidationError extends Error {
  constructor(message) { super(message); this.status = 400 }
}

export const str = (v, field, { max = 500, required = true } = {}) => {
  if (v === undefined || v === null || v === '') {
    if (required) throw new ValidationError(`${field} is required.`)
    return undefined
  }
  if (typeof v !== 'string') throw new ValidationError(`${field} must be a string.`)
  return v.slice(0, max)
}

export const int = (v, field, { min = -Infinity, max = Infinity } = {}) => {
  const n = Number(v)
  if (!Number.isFinite(n)) throw new ValidationError(`${field} must be a number.`)
  const i = Math.round(n)
  if (i < min || i > max) throw new ValidationError(`${field} out of range.`)
  return i
}

export const oneOf = (v, field, options, fallback) => {
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback
    throw new ValidationError(`${field} is required.`)
  }
  if (!options.includes(v)) throw new ValidationError(`${field} must be one of: ${options.join(', ')}.`)
  return v
}

export function validateCreateOrder(d = {}) {
  const animalIds = Array.isArray(d.animalIds) ? d.animalIds.filter((x) => typeof x === 'string').slice(0, 10) : []
  if (animalIds.length === 0) throw new ValidationError('Provide 1–10 animalIds.')
  const out = {
    animalIds,
    deliveryMethod: oneOf(d.deliveryMethod, 'deliveryMethod', ['standard', 'express', 'pickup'], 'standard'),
    paymentMethod: oneOf(d.paymentMethod, 'paymentMethod', ['bachs', 'pod'], 'bachs'),
    couponCode: str(d.couponCode, 'couponCode', { required: false, max: 40 }),
    recipientName: str(d.recipientName, 'recipientName', { required: false, max: 120 }),
    email: str(d.email, 'email', { required: false, max: 200 }),
    phone: str(d.phone, 'phone', { required: false, max: 40 }),
    notes: str(d.notes, 'notes', { required: false, max: 500 }),
    idempotencyKey: str(d.idempotencyKey, 'idempotencyKey', { required: false, max: 128 }),
    deliveryAddress: null,
  }
  if (d.deliveryAddress && typeof d.deliveryAddress === 'object') {
    const a = d.deliveryAddress
    out.deliveryAddress = {
      recipient: str(a.recipient, 'deliveryAddress.recipient', { required: false, max: 120 }),
      country: str(a.country, 'deliveryAddress.country', { required: false, max: 4 }),
      region: str(a.region, 'deliveryAddress.region', { required: false, max: 80 }),
      street: str(a.street, 'deliveryAddress.street', { required: false, max: 200 }),
      city: str(a.city, 'deliveryAddress.city', { required: false, max: 80 }),
      postal: str(a.postal, 'deliveryAddress.postal', { required: false, max: 20 }),
      landmark: str(a.landmark, 'deliveryAddress.landmark', { required: false, max: 200 }),
      instructions: str(a.instructions, 'deliveryAddress.instructions', { required: false, max: 500 }),
      lat: typeof a.lat === 'number' ? a.lat : null,
      lng: typeof a.lng === 'number' ? a.lng : null,
    }
  }
  return out
}

export const DELIVERY_DEFAULTS = { standardFeeCents: 4900, expressMultiplier: 2, pickupFeeCents: 0 }

export function deliveryFeeCents(method, fees = DELIVERY_DEFAULTS) {
  if (method === 'express') return fees.standardFeeCents * fees.expressMultiplier
  if (method === 'pickup') return fees.pickupFeeCents
  return fees.standardFeeCents
}

export function podSplit(totalCents, pct) {
  const commitment = Math.round((totalCents * pct) / 100)
  return { commitment, balance: totalCents - commitment }
}
