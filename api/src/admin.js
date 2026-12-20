// Phase 6 — privileged admin operations that Firestore rules reserve for the
// backend (orders + deliveries are `write: if false`). Everything else the
// admin dashboard needs is claim-gated direct Firestore access.

import { ApiError } from './jwt.js'
import { getDoc, runTransaction, w } from './firestore.js'
import { str, oneOf } from './validate.js'
import { audit, requireRole } from './handlers.js'

const rid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20)

export const ORDER_TRANSITIONS = {
  // Only forward fulfilment transitions — payment status is never touched here.
  pending_payment: ['cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
}
const STAFF = ['superAdmin', 'storeManager', 'orderManager']
const DELIVERY_STAFF = ['superAdmin', 'deliveryManager', 'orderManager']

export async function adminUpdateOrderStatus(env, auth, body) {
  requireRole(auth, STAFF)
  const orderId = str(body?.orderId, 'orderId')
  const to = oneOf(body?.status, 'status', Object.values(ORDER_TRANSITIONS).flat())
  const note = str(body?.note, 'note', { required: false, max: 300 })

  await runTransaction(env, async (tx) => {
    const o = await getDoc(env, `orders/${orderId}`, tx.transaction)
    if (!o.exists) throw new ApiError(404, 'Order not found.')
    const allowed = ORDER_TRANSITIONS[o.data.status] ?? []
    if (!allowed.includes(to)) {
      throw new ApiError(409, `Cannot move order from ${o.data.status} to ${to}.`)
    }
    const now = new Date()
    tx.writes.push(
      w.update(env, `orders/${orderId}`, { status: to, updatedAt: now }),
      w.set(env, `orders/${orderId}/statusHistory/${rid()}`, {
        from: o.data.status, to, by: auth.uid, note: note ?? null, at: now,
      }),
    )
    // Cancelling a confirmed/processing order returns animals to available.
    if (to === 'cancelled') {
      const { listCollection, listWhere, where } = await import('./firestore.js')
      const items = await listCollection(env, `orders/${orderId}/items`, tx.transaction)
      for (const item of items) {
        const a = await getDoc(env, `animals/${item.data.animalId}`, tx.transaction)
        if (a.exists && a.data.status === 'reserved') {
          tx.writes.push(w.update(env, `animals/${item.data.animalId}`, { status: 'available', updatedAt: now }))
        }
      }
      const res = await listWhere(env, 'inventoryReservations',
        [where.eq('orderId', orderId), where.eq('status', 'active')], 50, tx.transaction)
      for (const r of res) {
        tx.writes.push(w.update(env, `inventoryReservations/${r.id}`, { status: 'released', releasedAt: now }))
      }
    }
    return null
  })
  await audit(env, auth.uid, 'admin_order_status', 'orders', orderId, { to })
  return { ok: true }
}

export async function adminSaveDelivery(env, auth, body) {
  requireRole(auth, DELIVERY_STAFF)
  const deliveryId = body?.deliveryId ? str(body.deliveryId, 'deliveryId') : rid()
  const orderId = str(body?.orderId, 'orderId')
  const fields = {
    orderId,
    status: oneOf(body?.status, 'status',
      ['pending', 'assigned', 'dispatched', 'in_transit', 'delivered', 'failed', 'cancelled'], 'pending'),
    courierName: str(body?.courierName, 'courierName', { required: false, max: 120 }) ?? null,
    courierPhone: str(body?.courierPhone, 'courierPhone', { required: false, max: 40 }) ?? null,
    courierCompany: str(body?.courierCompany, 'courierCompany', { required: false, max: 120 }) ?? null,
    trackingRef: str(body?.trackingRef, 'trackingRef', { required: false, max: 120 }) ?? null,
    dispatchedAt: body?.status === 'dispatched' || body?.status === 'in_transit' ? new Date() : null,
    deliveredAt: body?.status === 'delivered' ? new Date() : null,
    notes: str(body?.notes, 'notes', { required: false, max: 500 }) ?? null,
    updatedAt: new Date(),
  }
  // Validate the order exists and capture the customer for rule-scoped reads.
  const order = await getDoc(env, `orders/${orderId}`)
  if (!order.exists) throw new ApiError(404, 'Order not found.')
  fields.orderCode = order.data.orderCode ?? null
  fields.customerId = order.data.customerId ?? null

  const { serviceAccountToken } = await import('./jwt.js')
  const { docName, toFields } = await import('./firestore.js')
  await fetch(`https://firestore.googleapis.com/v1/${docName(env, `deliveries/${deliveryId}`)}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${await serviceAccountToken(env)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: toFields(fields) }),
  })
  await audit(env, auth.uid, 'admin_delivery_save', 'deliveries', deliveryId, { orderId, status: fields.status })
  return { deliveryId }
}
