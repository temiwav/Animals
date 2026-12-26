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
