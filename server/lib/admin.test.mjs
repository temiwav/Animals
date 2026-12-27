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
    const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k', SECRETS_ENCRYPTION_KEY: 'test-master-key' }
    try {
      const r = await setIntegrationSecret(env, ADMIN, { name: 'RESEND_API_KEY', value: 're_secret_123' })
      expect(r.saved).toBe(true)
      expect(JSON.stringify(r)).not.toContain('re_secret_123')
      // only AES-256-GCM ciphertext reaches PostgREST — never plaintext
      const bodies = spy.mock.calls.map((c) => JSON.stringify(c[1]?.body))
      expect(bodies.some((b) => b.includes('re_secret_123'))).toBe(false)
      expect(bodies.some((b) => b.includes('v1.'))).toBe(true)
    } finally { globalThis.fetch = restore }
  })
  it('refuses to store without SECRETS_ENCRYPTION_KEY (no plaintext fallback)', async () => {
    const spy = vi.fn(); const restore = globalThis.fetch; globalThis.fetch = spy
    try {
      await expect(setIntegrationSecret({ SUPABASE_URL: 'https://x', SUPABASE_SERVICE_ROLE_KEY: 'k' }, ADMIN, { name: 'RESEND_API_KEY', value: 'x' }))
        .rejects.toMatchObject({ status: 503 })
      expect(spy).not.toHaveBeenCalled()
    } finally { globalThis.fetch = restore }
  })
})

import { removeIntegrationSecret } from './secrets.js'
import { encryptSecret, decryptSecret } from './crypto.js'

describe('crypto — AES-256-GCM', () => {
  const env = { SECRETS_ENCRYPTION_KEY: 'unit-test-master-key' }
  it('encrypts with unique IV and round-trips', () => {
    const a = encryptSecret(env, 'super-secret-value')
    const b = encryptSecret(env, 'super-secret-value')
    expect(a).toMatch(/^v1\./)
    expect(a).not.toContain('super-secret-value')
    expect(a).not.toBe(b) // unique IV per write
    expect(decryptSecret(env, a)).toBe('super-secret-value')
  })
  it('resolves legacy plaintext rows', () => {
    expect(decryptSecret(env, 'legacy-plain')).toBe('legacy-plain')
  })
  it('fails tag verification with the wrong key', () => {
    const ct = encryptSecret(env, 'x')
    expect(() => decryptSecret({ SECRETS_ENCRYPTION_KEY: 'wrong' }, ct)).toThrow()
  })
  it('throws 503 when the master key is missing', () => {
    try { encryptSecret({}, 'x'); expect.unreachable() } catch (e) { expect(e.status).toBe(503) }
  })
})

describe('removeIntegrationSecret', () => {
  it('denies non-superAdmin callers', async () => {
    for (const [, auth] of nonAdminAuth) {
      await expect(removeIntegrationSecret({}, auth, { name: 'RESEND_API_KEY' }))
        .rejects.toMatchObject({ status: 403 })
    }
  })
  it('rejects names outside the whitelist', async () => {
    await expect(removeIntegrationSecret({}, ADMIN, { name: 'SUPABASE_SERVICE_ROLE_KEY' }))
      .rejects.toMatchObject({ status: 400 })
  })
  it('issues a PostgREST delete for a whitelisted name', async () => {
    const spy = vi.fn(async () => new Response(null, { status: 204 }))
    const restore = globalThis.fetch; globalThis.fetch = spy
    try {
      const env = { SUPABASE_URL: 'https://x', SUPABASE_SERVICE_ROLE_KEY: 'k' }
      const r = await removeIntegrationSecret(env, ADMIN, { name: 'RESEND_API_KEY' })
      expect(r.removed).toBe(true)
      expect(spy.mock.calls[0][1].method).toBe('DELETE')
      expect(String(spy.mock.calls[0][0])).toContain('name=eq.RESEND_API_KEY')
    } finally { globalThis.fetch = restore }
  })
})
