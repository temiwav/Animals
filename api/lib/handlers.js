// Trusted business operations — serverless API on Supabase Postgres.
// Atomic multi-write operations run inside SECURITY DEFINER RPC functions
// (supabase/migrations/0003_functions.sql) — each call is one transaction.

import { ApiError } from './jwt.js'
import { dbGet, dbInsert, dbPatch, dbRpc, dbWhere, rid } from './db.js'
import { validateCreateOrder, str, ValidationError } from './validate.js'
import { queueEmail } from './email.js'

const STAFF_ROLES = ['superAdmin', 'storeManager', 'veterinarian', 'orderManager', 'financeManager', 'deliveryManager']

export function requireRole(auth, roles) {
  if (!roles.some((r) => auth[r] === true)) {
    throw new ApiError(403, 'Insufficient permissions.')
  }
}

export async function audit(env, uid, action, collection, docId, meta = {}) {
  try {
    await dbInsert(env, 'audit_logs', {
      id: rid(), uid: String(uid), action, collection, docId, meta, at: new Date().toISOString(),
    })
  } catch { /* audit must not break the operation */ }
}

const staffFlag = (auth) => Boolean(auth.superAdmin || auth.orderManager)

// ---------------------------------------------------------- reserveAnimal
export async function reserveAnimal(env, auth, body) {
  const animalId = str(body?.animalId, 'animalId')
  // Opportunistic cleanup — cron runs at most daily on Vercel's free tier,
  // so expired holds are also released whenever someone reserves.
  await expireReservations(env).catch(() => 0)
  return dbRpc(env, 'rpc_reserve_animal', { p_animal_id: animalId, p_customer: auth.uid })
}

// -------------------------------------------------------- releaseReservation
export async function releaseReservation(env, auth, body) {
  const reservationId = str(body?.reservationId, 'reservationId')
  await dbRpc(env, 'rpc_release_reservation', {
    p_reservation_id: reservationId, p_uid: auth.uid, p_staff: staffFlag(auth),
  })
  await audit(env, auth.uid, 'release_reservation', 'inventoryReservations', reservationId)
  return { ok: true }
}

// -------------------------------------------------------- expireReservations
export async function expireReservations(env) {
  return { released: await dbRpc(env, 'rpc_expire_reservations') }
}

// ------------------------------------------------------------- createOrder
export async function createOrder(env, auth, body) {
  const d = validateCreateOrder(body)
  const result = await dbRpc(env, 'rpc_create_order', {
    ...d,
    couponCode: d.couponCode ?? null,
    customerId: auth.uid,
  })
  await audit(env, auth.uid, 'create_order', 'orders', result.orderId,
    { orderCode: result.orderCode, totalCents: result.totalCents })
  const order = await dbGet(env, 'orders', result.orderId).catch(() => null)
  if (order) {
    queueEmail(env, { kind: 'order-confirmation', to: order.email ?? auth.email, orderId: result.orderId, order })
      .catch(() => {}) // email must never break checkout
  }
  return result
}

// ------------------------------------------------------------- cancelOrder
export async function cancelOrder(env, auth, body) {
  const orderId = str(body?.orderId, 'orderId')
  await dbRpc(env, 'rpc_cancel_order', { p_order_id: orderId, p_uid: auth.uid, p_staff: staffFlag(auth) })
  await audit(env, auth.uid, 'cancel_order', 'orders', orderId)
  const co = await dbGet(env, 'orders', orderId).catch(() => null)
  if (co) queueEmail(env, { kind: 'order-status', to: co.email ?? auth.email, orderId, order: co, status: 'cancelled' }).catch(() => {})
  return { ok: true }
}

// -------------------------------------------------------- calculateDiscount
export async function calculateDiscount(env, _auth, body) {
  const code = str(body?.couponCode, 'couponCode', { max: 40 }).toUpperCase()
  const subtotal = Number(body?.subtotalCents)
  if (!Number.isFinite(subtotal) || subtotal < 0) throw new ValidationError('subtotalCents must be a non-negative number.')
  return dbRpc(env, 'rpc_validate_coupon', { p_code: code, p_subtotal: Math.round(subtotal) })
}

// ------------------------------------------------------- verifyMedicalRecord
export async function verifyMedicalRecord(env, auth, body) {
  requireRole(auth, ['superAdmin'])
  const animalId = str(body?.animalId, 'animalId')
  const recordId = str(body?.recordId, 'recordId')
  const documentId = str(body?.documentId, 'documentId', { required: false, max: 80 })
  const approve = body?.approve === true
  const reason = str(body?.reason, 'reason', { required: false })
  const fields = approve
    ? { status: 'verified', verifiedBy: auth.uid, verifiedAt: new Date().toISOString() }
    : { status: 'rejected', verifiedBy: auth.uid, verifiedAt: new Date().toISOString(), rejectionReason: reason ?? null }
  if (documentId && approve) fields.customerVisible = body?.customerVisible === true
  await dbPatch(env, documentId ? 'medical_documents' : 'medical_records',
    documentId ? `id=eq.${documentId}` : `id=eq.${recordId}&animalId=eq.${animalId}`, fields)
  await audit(env, auth.uid, approve ? 'verify_medical' : 'reject_medical', 'medicalRecords', recordId, { animalId })
  return { ok: true }
}

// ------------------------------------------------------------ assignStaffRole
export async function assignStaffRole(env, auth, body) {
  requireRole(auth, ['superAdmin'])
  const targetUid = str(body?.uid, 'uid')
  const roles = (Array.isArray(body?.roles) ? body.roles : []).filter((r) => STAFF_ROLES.includes(r))
  await dbRpc(env, 'rpc_set_staff_roles', { p_target: targetUid, p_roles: roles, p_granter: auth.uid })
  await audit(env, auth.uid, 'assign_staff_role', 'staff', targetUid, { roles })
  return { ok: true }
}
