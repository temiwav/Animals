// Trusted business operations — Worker equivalents of the Firebase Cloud
// Functions. Firestore REST transactions provide the same atomicity.

import { ApiError, serviceAccountToken } from './jwt.js'
import { getDoc, listWhere, listCollection, runTransaction, w, where, docName, toFields } from './firestore.js'
import { validateCreateOrder, deliveryFeeCents, podSplit, str, DELIVERY_DEFAULTS, ValidationError } from './validate.js'

const RESERVATION_TTL_MIN = 30
const STAFF_ROLES = ['superAdmin', 'storeManager', 'veterinarian', 'orderManager', 'financeManager', 'deliveryManager']

const now = () => new Date().toISOString()
const rid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20)

export function requireRole(auth, roles) {
  if (!roles.some((r) => auth[r] === true)) {
    throw new ApiError(403, 'Insufficient permissions.')
  }
}

export async function audit(env, uid, action, collection, docId, meta = {}) {
  try {
    await fetch('https://firestore.googleapis.com/v1/projects/' + env.FIREBASE_PROJECT_ID
      + '/databases/(default)/documents/auditLogs?documentId=' + rid(), {
        method: 'POST',
        headers: { Authorization: `Bearer ${await serviceAccountToken(env)}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: toAuditFields(uid, action, collection, docId, meta) }),
      })
  } catch { /* audit must not break the operation */ }
}

const toAuditFields = (uid, action, collection, docId, meta) =>
  toFields({ uid, action, collection, docId, meta, at: new Date() })

// ---------------------------------------------------------- reserveAnimal
export async function reserveAnimal(env, auth, body) {
  const animalId = str(body?.animalId, 'animalId')
  return runTransaction(env, async (tx) => {
    const a = await getDoc(env, `animals/${animalId}`, tx.transaction)
    if (!a.exists) throw new ApiError(404, 'Animal not found.')
    if (a.data.status !== 'available' || a.data.published !== true) {
      throw new ApiError(409, `Animal is ${a.data.status}.`)
    }
    const active = await listWhere(env, 'inventoryReservations',
      [where.eq('animalId', animalId), where.eq('status', 'active')], 1, tx.transaction)
    if (active.length) throw new ApiError(409, 'Animal already reserved.')

    const reservationId = rid()
    const expiresAt = new Date(Date.now() + RESERVATION_TTL_MIN * 60_000)
    tx.writes.push(
      w.set(env, `inventoryReservations/${reservationId}`, {
        animalId, customerId: auth.uid, orderId: null, status: 'active',
        createdAt: new Date(), expiresAt,
      }),
      w.update(env, `animals/${animalId}`, { status: 'reserved', updatedAt: new Date() }),
    )
    return { reservationId, expiresAt: expiresAt.toISOString() }
  })
}

// -------------------------------------------------------- releaseReservation
export async function releaseReservation(env, auth, body) {
  const reservationId = str(body?.reservationId, 'reservationId')
  await runTransaction(env, async (tx) => {
    const r = await getDoc(env, `inventoryReservations/${reservationId}`, tx.transaction)
    if (!r.exists || r.data.status !== 'active') return
    if (r.data.customerId !== auth.uid && !auth.superAdmin && !auth.orderManager) {
      throw new ApiError(403, 'Not your reservation.')
    }
    tx.writes.push(w.update(env, `inventoryReservations/${reservationId}`, { status: 'released', releasedAt: new Date() }))
    const a = await getDoc(env, `animals/${r.data.animalId}`, tx.transaction)
    if (a.exists && a.data.status === 'reserved') {
      tx.writes.push(w.update(env, `animals/${r.data.animalId}`, { status: 'available', updatedAt: new Date() }))
    }
    return null
  })
  await audit(env, auth.uid, 'release_reservation', 'inventoryReservations', reservationId)
  return { ok: true }
}

// -------------------------------------------------------- expireReservations
export async function expireReservations(env) {
  const expired = await listWhere(env, 'inventoryReservations', [
    where.eq('status', 'active'),
    { fieldFilter: { field: { fieldPath: 'expiresAt' }, op: 'LESS_THAN', value: { timestampValue: now() } } },
  ], 200)
  if (!expired.length) return { released: 0 }
  // Release via a batched commit (non-transactional is acceptable — each write
  // is idempotent and guarded by the status check in reserve/createOrder).
  const writes = []
  for (const r of expired) {
    writes.push(w.update(env, `inventoryReservations/${r.id}`, { status: 'expired', releasedAt: new Date() }))
    writes.push(w.update(env, `animals/${r.data.animalId}`, { status: 'available', updatedAt: new Date() }))
  }
  const token = await serviceAccountToken(env)
  await fetch(`https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents:commit`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ writes }),
  })
  return { released: expired.length }
}

// ------------------------------------------------------------- createOrder
export async function createOrder(env, auth, body) {
  const d = validateCreateOrder(body)

  if (d.idempotencyKey) {
    const prev = await listWhere(env, 'orders', [where.eq('idempotencyKey', d.idempotencyKey)], 1)
    if (prev.length) return prev[0].data.summary
  }

  const result = await runTransaction(env, async (tx) => {
    // Delivery fees from business settings (never client input).
    const feeDoc = await getDoc(env, 'businessSettings/deliveryFees', tx.transaction)
    const fees = feeDoc.exists ? { ...DELIVERY_DEFAULTS, ...feeDoc.data } : DELIVERY_DEFAULTS
    const deliveryFee = deliveryFeeCents(d.deliveryMethod, fees)

    // Lock + validate animals; prices from Firestore only.
    let subtotal = 0
    const animals = []
    for (const id of d.animalIds) {
      const a = await getDoc(env, `animals/${id}`, tx.transaction)
      if (!a.exists) throw new ApiError(404, `Animal ${id} not found.`)
      if (a.data.status !== 'available' || a.data.published !== true) {
        throw new ApiError(409, `${a.data.animalCode ?? id} is not available.`)
      }
      subtotal += a.data.priceCents
      animals.push({ id, code: a.data.animalCode, name: a.data.name, priceCents: a.data.priceCents })
    }

    // Coupon validated inside the transaction.
    let discount = 0
    if (d.couponCode) {
      const code = d.couponCode.toUpperCase()
      const cSnap = await listWhere(env, 'coupons',
        [where.eq('code', code), where.eq('active', true)], 1, tx.transaction)
      if (!cSnap.length) throw new ApiError(409, 'Invalid or expired coupon.')
      const disc = await getDoc(env, `discounts/${cSnap[0].data.discountId}`, tx.transaction)
      if (!disc.exists || disc.data.active !== true) throw new ApiError(409, 'Promotion inactive.')
      if (disc.data.minSpendCents && subtotal < disc.data.minSpendCents) {
        throw new ApiError(409, 'Coupon minimum spend not met.')
      }
      discount = disc.data.type === 'percentage'
        ? Math.round((subtotal * disc.data.value) / 100)
        : Math.min(disc.data.value ?? 0, subtotal)
    }

    // Auto discounts.
    const auto = await listWhere(env, 'discounts',
      [where.eq('active', true), where.eq('appliesTo', 'all')], 20, tx.transaction)
    for (const disc of auto) {
      const x = disc.data
      if (x.minSpendCents && subtotal < x.minSpendCents) continue
      if (x.minItems && animals.length < x.minItems) continue
      if (x.maxRedemptions && (x.timesRedeemed ?? 0) >= x.maxRedemptions) continue
      discount += x.type === 'percentage'
        ? Math.round((subtotal * (x.value ?? 0)) / 100)
        : Math.min(x.value ?? 0, subtotal)
    }
    discount = Math.min(discount, subtotal)
    const total = subtotal - discount + deliveryFee

    // POD split from settings.
    let podPct = null, podFee = null, podBalance = null
    if (d.paymentMethod === 'pod') {
      const cfg = await getDoc(env, 'businessSettings/podCommitmentPct', tx.transaction)
      podPct = cfg.exists ? Number(cfg.data.value ?? 20) : 20
      const { commitment, balance } = podSplit(total, podPct)
      podFee = commitment; podBalance = balance
    }

    const orderId = rid()
    const orderCode = 'PM-ORD-' + Date.now().toString(36).toUpperCase()
    const summary = { orderId, orderCode, subtotalCents: subtotal, discountCents: discount, deliveryFeeCents: deliveryFee, totalCents: total }

    tx.writes.push(w.set(env, `orders/${orderId}`, {
      orderCode, customerId: auth.uid, status: 'pending_payment', paymentStatus: 'unpaid',
      subtotalCents: subtotal, discountCents: discount, deliveryFeeCents: deliveryFee,
      totalCents: total, currency: 'USD',
      paymentMethod: d.paymentMethod, deliveryMethod: d.deliveryMethod,
      podCommitmentPct: podPct, podCommitmentCents: podFee, podBalanceCents: podBalance,
      recipientName: d.recipientName ?? null, email: d.email ?? null,
      phone: d.phone ?? null, notes: d.notes ?? null,
      deliveryAddress: d.deliveryAddress, couponCode: d.couponCode?.toUpperCase() ?? null,
      idempotencyKey: d.idempotencyKey ?? null,
      placedAt: new Date(), summary,
    }))
    for (const a of animals) {
      tx.writes.push(
        w.set(env, `orders/${orderId}/items/${rid()}`, {
          animalId: a.id, animalCode: a.code, name: a.name,
          unitPriceCents: a.priceCents, finalPriceCents: a.priceCents,
        }),
        w.set(env, `inventoryReservations/${rid()}`, {
          animalId: a.id, customerId: auth.uid, orderId, status: 'active',
          createdAt: new Date(), expiresAt: new Date(Date.now() + 60 * 60_000),
        }),
        w.update(env, `animals/${a.id}`, { status: 'reserved', updatedAt: new Date() }),
      )
    }
    return summary
  })
  await audit(env, auth.uid, 'create_order', 'orders', result.orderId, { orderCode: result.orderCode, totalCents: result.totalCents })
  return result
}

// ------------------------------------------------------------- cancelOrder
export async function cancelOrder(env, auth, body) {
  const orderId = str(body?.orderId, 'orderId')
  await runTransaction(env, async (tx) => {
    const o = await getDoc(env, `orders/${orderId}`, tx.transaction)
    if (!o.exists) throw new ApiError(404, 'Order not found.')
    if (o.data.customerId !== auth.uid && !auth.superAdmin && !auth.orderManager) {
      throw new ApiError(403, 'Not your order.')
    }
    if (['delivered', 'cancelled', 'refunded'].includes(o.data.status)) {
      throw new ApiError(409, `Cannot cancel order in status ${o.data.status}.`)
    }
    tx.writes.push(
      w.update(env, `orders/${orderId}`, { status: 'cancelled', cancelledAt: new Date() }),
      w.set(env, `orders/${orderId}/statusHistory/${rid()}`, { from: o.data.status, to: 'cancelled', by: auth.uid, at: new Date() }),
    )
    // Restore reserved animals and release order reservations.
    const items = await listCollection(env, `orders/${orderId}/items`, tx.transaction)
    for (const item of items) {
      const a = await getDoc(env, `animals/${item.data.animalId}`, tx.transaction)
      if (a.exists && a.data.status === 'reserved') {
        tx.writes.push(w.update(env, `animals/${item.data.animalId}`, { status: 'available', updatedAt: new Date() }))
      }
    }
    const res = await listWhere(env, 'inventoryReservations',
      [where.eq('orderId', orderId), where.eq('status', 'active')], 50, tx.transaction)
    for (const r of res) {
      tx.writes.push(w.update(env, `inventoryReservations/${r.id}`, { status: 'released', releasedAt: new Date() }))
    }
    return null
  })
  await audit(env, auth.uid, 'cancel_order', 'orders', orderId)
  return { ok: true }
}

// -------------------------------------------------------- calculateDiscount
export async function calculateDiscount(env, _auth, body) {
  const code = str(body?.couponCode, 'couponCode', { max: 40 }).toUpperCase()
  const subtotal = Number(body?.subtotalCents)
  if (!Number.isFinite(subtotal) || subtotal < 0) throw new ValidationError('subtotalCents must be a non-negative number.')
  const cSnap = await listWhere(env, 'coupons', [where.eq('code', code), where.eq('active', true)], 1)
  if (!cSnap.length) throw new ApiError(404, 'Invalid or expired coupon.')
  const disc = await getDoc(env, `discounts/${cSnap[0].data.discountId}`)
  if (!disc.exists || disc.data.active !== true) throw new ApiError(409, 'Promotion inactive.')
  if (disc.data.minSpendCents && subtotal < disc.data.minSpendCents) {
    throw new ApiError(409, 'Minimum spend not met.')
  }
  const discountCents = disc.data.type === 'percentage'
    ? Math.round((subtotal * disc.data.value) / 100)
    : Math.min(disc.data.value, subtotal)
  return { discountCents, discountId: cSnap[0].data.discountId }
}

// ------------------------------------------------------- verifyMedicalRecord
export async function verifyMedicalRecord(env, auth, body) {
  requireRole(auth, ['veterinarian', 'superAdmin', 'storeManager'])
  const animalId = str(body?.animalId, 'animalId')
  const recordId = str(body?.recordId, 'recordId')
  const approve = body?.approve === true
  const reason = str(body?.reason, 'reason', { required: false })
  const path = `animals/${animalId}/medicalRecords/${recordId}`
  const fields = approve
    ? { status: 'verified', verifiedBy: auth.uid, verifiedAt: new Date() }
    : { status: 'rejected', verifiedBy: auth.uid, verifiedAt: new Date(), rejectionReason: reason ?? null }
  const token = await serviceAccountToken(env)
  const mask = Object.keys(fields).map((k) => `updateMask.fieldPaths=${k}`).join('&')
  await fetch(`https://firestore.googleapis.com/v1/${docName(env, path)}?${mask}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: toFields(fields) }),
  })
  await audit(env, auth.uid, approve ? 'verify_medical' : 'reject_medical', 'medicalRecords', recordId, { animalId })
  return { ok: true }
}

// ------------------------------------------- generateMedicalDocumentAccess
export async function generateMedicalDocumentAccess(env, auth, body) {
  const animalId = str(body?.animalId, 'animalId')
  requireRole(auth, ['superAdmin', 'storeManager', 'veterinarian'])
  // Private medical documents require object storage; Firebase Storage is not
  // provisioned, so the endpoint reports honestly instead of faking access.
  if (!env.MEDICAL_DOCS_BUCKET) {
    throw new ApiError(503, 'Private medical document storage is not configured yet.')
  }
  throw new ApiError(503, 'Medical document access is not available in this deployment.')
}

// ------------------------------------------------------------ assignStaffRole
export async function assignStaffRole(env, auth, body) {
  requireRole(auth, ['superAdmin'])
  const targetUid = str(body?.uid, 'uid')
  const roles = (Array.isArray(body?.roles) ? body.roles : []).filter((r) => STAFF_ROLES.includes(r))
  const token = await serviceAccountToken(env)
  const claims = Object.fromEntries(roles.map((r) => [r, true]))
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/accounts:update`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ localId: targetUid, customAttributes: JSON.stringify(claims) }),
    },
  )
  if (!res.ok) throw new ApiError(502, 'Could not assign staff role.')
  await audit(env, auth.uid, 'assign_staff_role', 'staff', targetUid, { roles })
  return { ok: true }
}
