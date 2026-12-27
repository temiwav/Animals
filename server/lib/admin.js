// Privileged admin operations — Postgres writes the client can never do.
// Atomic transitions run inside rpc_* functions (single transaction).

import { ApiError } from './jwt.js'
import { dbGet, dbPatch, dbInsert, dbRpc, rid } from './db.js'
import { str, oneOf } from './validate.js'
import { audit, requireRole } from './handlers.js'
import { queueEmail } from './email.js'

// Admin-write operations are superAdmin-only (current access policy).
const STAFF = ['superAdmin']
const DELIVERY_STAFF = ['superAdmin']

export const ORDER_TRANSITIONS = {
  pending_payment: ['cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
}

export async function adminUpdateOrderStatus(env, auth, body) {
  requireRole(auth, STAFF)
  const orderId = str(body?.orderId, 'orderId')
  const to = oneOf(body?.status, 'status', Object.values(ORDER_TRANSITIONS).flat())
  const note = str(body?.note, 'note', { required: false, max: 300 })
  await dbRpc(env, 'rpc_admin_order_status', {
    p_order_id: orderId, p_to: to, p_by: auth.uid, p_note: note ?? null,
  })
  await audit(env, auth.uid, 'admin_order_status', 'orders', orderId, { to })
  const o = await dbGet(env, 'orders', orderId).catch(() => null)
  if (o?.email) queueEmail(env, { kind: 'order-status', to: o.email, orderId: `${orderId}-${to}`, order: o, status: to }).catch(() => {})
  return { ok: true }
}

export async function adminSaveDelivery(env, auth, body) {
  requireRole(auth, DELIVERY_STAFF)
  const deliveryId = body?.deliveryId ? str(body.deliveryId, 'deliveryId') : rid()
  const orderId = str(body?.orderId, 'orderId')
  const order = await dbGet(env, 'orders', orderId)
  if (!order) throw new ApiError(404, 'Order not found.')

  await dbInsert(env, 'deliveries', {
    id: deliveryId,
    orderId,
    orderCode: order.orderCode ?? null,
    customerId: order.customerId ?? null,
    status: oneOf(body?.status, 'status',
      ['pending', 'assigned', 'dispatched', 'in_transit', 'delivered', 'failed', 'cancelled'], 'pending'),
    courierName: str(body?.courierName, 'courierName', { required: false, max: 120 }) ?? null,
    courierPhone: str(body?.courierPhone, 'courierPhone', { required: false, max: 40 }) ?? null,
    courierCompany: str(body?.courierCompany, 'courierCompany', { required: false, max: 120 }) ?? null,
    trackingRef: str(body?.trackingRef, 'trackingRef', { required: false, max: 120 }) ?? null,
    dispatchedAt: (body?.status === 'dispatched' || body?.status === 'in_transit') ? new Date().toISOString() : null,
    deliveredAt: body?.status === 'delivered' ? new Date().toISOString() : null,
    notes: str(body?.notes, 'notes', { required: false, max: 500 }) ?? null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }, { upsert: true })
  await audit(env, auth.uid, 'admin_delivery_save', 'deliveries', deliveryId, { orderId, status: body?.status })
  if (order.email && (body?.status === 'dispatched' || body?.status === 'in_transit' || body?.status === 'delivered')) {
    queueEmail(env, { kind: 'order-status', to: order.email, orderId: `${orderId}-delivery-${body.status}`, order, status: `delivery ${body.status.replace('_', ' ')}` }).catch(() => {})
  }
  return { deliveryId }
}
