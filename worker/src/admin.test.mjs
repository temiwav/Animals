import { describe, it, expect } from 'vitest'
import { ORDER_TRANSITIONS } from './admin.js'

describe('admin order transitions', () => {
  it('never allows payment-status bypass or backwards moves', () => {
    expect(ORDER_TRANSITIONS.pending_payment).toEqual(['cancelled'])
    expect(ORDER_TRANSITIONS.confirmed).toContain('processing')
    expect(ORDER_TRANSITIONS.shipped).toEqual(['delivered'])
    // Terminal states have no exits — staff cannot resurrect paid orders.
    expect(ORDER_TRANSITIONS.delivered).toBeUndefined()
    expect(ORDER_TRANSITIONS.cancelled).toBeUndefined()
    // No transition ever touches paymentStatus (fulfilment only).
    for (const targets of Object.values(ORDER_TRANSITIONS)) {
      expect(targets).not.toContain('paid')
    }
  })
})

import { adminUpdateOrderStatus, adminSaveDelivery } from './admin.js'
import { verifyMedicalRecord, assignStaffRole } from './handlers.js'
import { generateAnimalListing } from './ai.js'
import { getImageUploadSignature } from './media.js'
import { refundPayment } from './payments.js'
import { testIntegration } from './integrations.js'

// Every privileged endpoint must 403 any caller lacking the exact superAdmin
// role — before touching the database (no env needed; requireRole throws first).
const privileged = [
  ['adminUpdateOrderStatus', adminUpdateOrderStatus, { orderId: 'x', status: 'confirmed' }],
  ['adminSaveDelivery', adminSaveDelivery, { orderId: 'x' }],
  ['verifyMedicalRecord', verifyMedicalRecord, { animalId: 'a', recordId: 'r', approve: true }],
  ['assignStaffRole', assignStaffRole, { targetUid: 'u', roles: ['superAdmin'] }],
  ['generateAnimalListing', generateAnimalListing, { species: 'dog', breedName: 'x', name: 'y' }],
  ['getImageUploadSignature', getImageUploadSignature, { animalId: 'a' }],
  ['refundPayment', refundPayment, { reference: 'r' }],
  ['testIntegration', testIntegration, { id: 'bachs' }],
]
const nonAdminAuth = [
  ['customer', {}],
  ['orderManager', { orderManager: true }],
  ['storeManager', { storeManager: true }],
  ['veterinarian', { veterinarian: true }],
  ['forged-superAdmin-string', { role: 'superAdmin' }], // wrong key shape — not a claim flag
]
describe('superAdmin-only privileged endpoints', () => {
  for (const [name, fn, body] of privileged)
    for (const [authName, auth] of nonAdminAuth)
      it(`${name} denies ${authName}`, async () => {
        await expect(fn({}, auth, body)).rejects.toMatchObject({ status: 403 })
      })
})

import { vi } from 'vitest'
import { setIntegrationSecret, STORABLE_SECRETS } from './secrets.js'
import { getIntegrationStatus } from './integrations.js'

const ADMIN = { uid: 'admin-1', email: 'a@b.c', superAdmin: true }
const ADMIN2 = { uid: 'admin-2', email: 'a@b.c', superAdmin: true }
const ADMIN3 = { uid: 'admin-3', email: 'a@b.c', superAdmin: true }

describe('setIntegrationSecret', () => {
  it('rejects non-superAdmin callers', async () => {
    for (const [, auth] of nonAdminAuth) {
      await expect(setIntegrationSecret({}, auth, { name: 'RESEND_API_KEY', value: 'x' }))
        .rejects.toMatchObject({ status: 403 })
    }
  })
  it('rejects names outside the whitelist', async () => {
    await expect(setIntegrationSecret({}, ADMIN, { name: 'SUPABASE_SERVICE_ROLE_KEY', value: 'x' }))
      .rejects.toMatchObject({ status: 400 })
    await expect(setIntegrationSecret({}, ADMIN, { name: 'EVIL', value: 'x' }))
      .rejects.toMatchObject({ status: 400 })
  })
  it('empty value preserves the existing secret and never calls the database', async () => {
    const spy = vi.fn()
    const restore = globalThis.fetch; globalThis.fetch = spy
    try {
      const r = await setIntegrationSecret({}, ADMIN, { name: 'RESEND_API_KEY', value: '  ' })
      expect(r).toEqual({ saved: false, preserved: true })
      expect(spy).not.toHaveBeenCalled()
    } finally { globalThis.fetch = restore }
  })
  it('saves a whitelisted secret and never returns the value', async () => {
    const spy = vi.fn(async () => new Response(null, { status: 201 }))
    const restore = globalThis.fetch; globalThis.fetch = spy
    const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' }
    try {
      const r = await setIntegrationSecret(env, ADMIN, { name: 'RESEND_API_KEY', value: 're_secret_123' })
      expect(r.saved).toBe(true)
      expect(JSON.stringify(r)).not.toContain('re_secret_123')
      // the value went to PostgREST upsert, nowhere else
      const bodies = spy.mock.calls.map((c) => JSON.stringify(c[1]?.body))
      expect(bodies.some((b) => b.includes('re_secret_123'))).toBe(true)
    } finally { globalThis.fetch = restore }
  })
})

describe('generateAnimalListing (superAdmin success path)', () => {
  const draft = {
    title: 'Blue Bicolor Ragdoll', description: 'Lovely kitten', faqs: [],
  }
  const env = { AI_API_KEY: 'AIza-fake-key', SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' }
  it('returns a draft for superAdmin', async () => {
    const restore = globalThis.fetch
    globalThis.fetch = vi.fn(async (url) => {
      if (String(url).includes('generativelanguage')) {
        return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(draft) } }] }), { status: 200 })
      }
      return new Response(null, { status: 201 }) // PostgREST writes
    })
    try {
      const r = await generateAnimalListing(env, ADMIN, { species: 'cat', breedName: 'Ragdoll', name: 'Mochi' })
      expect(r.draft.title).toBe('Blue Bicolor Ragdoll')
      expect(r.draft.model).toBe('gemini-2.0-flash')
    } finally { globalThis.fetch = restore }
  })
  it('maps a Gemini 403 to a clear provider error, not a fake draft', async () => {
    const restore = globalThis.fetch
    globalThis.fetch = vi.fn(async () => new Response('{"error":"PERMISSION_DENIED"}', { status: 403 }))
    try {
      await expect(generateAnimalListing(env, ADMIN2, { species: 'cat', breedName: 'Ragdoll', name: 'Mochi' }))
        .rejects.toMatchObject({ status: 502, message: expect.stringContaining('denied access') })
    } finally { globalThis.fetch = restore }
  })
  it('reports missing AI_API_KEY as 503', async () => {
    await expect(generateAnimalListing({}, ADMIN3, { species: 'cat', breedName: 'x', name: 'y' }))
      .rejects.toMatchObject({ status: 503 })
  })
  it('getIntegrationStatus denies non-superAdmin', async () => {
    await expect(getIntegrationStatus({}, {}, {})).rejects.toMatchObject({ status: 403 })
  })
})
