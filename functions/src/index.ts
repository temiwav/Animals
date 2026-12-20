import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getStorage } from 'firebase-admin/storage'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { onCall, HttpsError } from 'firebase-functions/v2/https'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { logger } from 'firebase-functions/v2'
import {
  db, requireAuth, requireRole, requireString, setStaffClaims, audit,
  type StaffRole,
} from './helpers'

initializeApp()

const RESERVATION_TTL_MIN = 30
const DEFAULT_DELIVERY_FEES = { standardFeeCents: 4900, expressMultiplier: 2, pickupFeeCents: 0 }

// ---------------------------------------------------------------- reserveAnimal
// Transactionally reserves a single animal. The Firestore transaction is the
// ONLY correct place to prevent double-booking — the client merely calls.
export const reserveAnimal = onCall(async (req) => {
  const uid = requireAuth(req)
  const animalId = requireString(req.data?.animalId, 'animalId')

  return db().runTransaction(async (tx) => {
    const aRef = db().collection('animals').doc(animalId)
    const aSnap = await tx.get(aRef)
    if (!aSnap.exists) throw new HttpsError('not-found', 'Animal not found.')
    const animal = aSnap.data()!
    if (animal.status !== 'available' || animal.published !== true) {
      throw new HttpsError('failed-precondition', `Animal is ${animal.status}.`)
    }
    // Belt-and-braces: no other active reservation for this animal.
    const active = await tx.get(
      db().collection('inventoryReservations')
        .where('animalId', '==', animalId)
        .where('status', '==', 'active')
        .limit(1),
    )
    if (!active.empty) throw new HttpsError('already-exists', 'Animal already reserved.')

    const rRef = db().collection('inventoryReservations').doc()
    const expiresAt = Timestamp.fromMillis(Date.now() + RESERVATION_TTL_MIN * 60_000)
    tx.set(rRef, {
      animalId, customerId: uid, status: 'active',
      createdAt: FieldValue.serverTimestamp(), expiresAt,
    })
    tx.update(aRef, { status: 'reserved', updatedAt: FieldValue.serverTimestamp() })
    return { reservationId: rRef.id, expiresAt: expiresAt.toDate().toISOString() }
  })
})

// ------------------------------------------------------- releaseReservation
export const releaseReservation = onCall(async (req) => {
  const uid = requireAuth(req)
  const reservationId = requireString(req.data?.reservationId, 'reservationId')

  await db().runTransaction(async (tx) => {
    const rRef = db().collection('inventoryReservations').doc(reservationId)
    const rSnap = await tx.get(rRef)
    if (!rSnap.exists) return
    const r = rSnap.data()!
    if (r.status !== 'active') return
    if (r.customerId !== uid && !req.auth?.token?.superAdmin && !req.auth?.token?.orderManager) {
      throw new HttpsError('permission-denied', 'Not your reservation.')
    }
    tx.update(rRef, { status: 'released', releasedAt: FieldValue.serverTimestamp() })
    const aRef = db().collection('animals').doc(r.animalId)
    const aSnap = await tx.get(aRef)
    if (aSnap.exists && aSnap.data()!.status === 'reserved') {
      tx.update(aRef, { status: 'available', updatedAt: FieldValue.serverTimestamp() })
    }
  })
  await audit(uid, 'release_reservation', 'inventoryReservations', reservationId)
  return { ok: true }
})

// ------------------------------------------------------- expireReservations
// Scheduled every 15 min — releases TTL-expired reservations.
export const expireReservations = onSchedule('every 15 minutes', async () => {
  const now = Timestamp.now()
  const expired = await db().collection('inventoryReservations')
    .where('status', '==', 'active').where('expiresAt', '<', now).get()
  if (expired.empty) return
  const batch = db().batch()
  for (const doc of expired.docs) {
    batch.update(doc.ref, { status: 'expired', releasedAt: FieldValue.serverTimestamp() })
    batch.update(db().collection('animals').doc(doc.data().animalId),
      { status: 'available', updatedAt: FieldValue.serverTimestamp() })
  }
  await batch.commit()
  logger.info(`expireReservations: released ${expired.size}`)
})

// ------------------------------------------------------------- createOrder
// Atomic order creation. Prices/discounts are computed from database values —
// client-supplied prices are never trusted.
export const createOrder = onCall(async (req) => {
  const uid = requireAuth(req)
  const d = req.data ?? {}
  const animalIds: string[] = Array.isArray(d.animalIds) ? d.animalIds : []
  if (animalIds.length === 0 || animalIds.length > 10) {
    throw new HttpsError('invalid-argument', 'Provide 1–10 animalIds.')
  }
  const deliveryMethod = ['standard', 'express', 'pickup'].includes(d.deliveryMethod)
    ? d.deliveryMethod : 'standard'
  const paymentMethod = d.paymentMethod === 'pod' ? 'pod' : 'bachs'
  const idem = typeof d.idempotencyKey === 'string' ? d.idempotencyKey.slice(0, 128) : null

  // Idempotency: same key → return the existing order.
  if (idem) {
    const prev = await db().collection('orders').where('idempotencyKey', '==', idem).limit(1).get()
    if (!prev.empty) return prev.docs[0].data().summary
  }

  const result = await db().runTransaction(async (tx) => {
    // 0. Delivery fees from business settings (admin-configured, not client input).
    const feeSnap = await tx.get(db().collection('businessSettings').doc('deliveryFees'))
    const fees = feeSnap.exists ? { ...DEFAULT_DELIVERY_FEES, ...feeSnap.data() } : DEFAULT_DELIVERY_FEES
    const deliveryFee = deliveryMethod === 'express'
      ? fees.standardFeeCents * fees.expressMultiplier
      : deliveryMethod === 'pickup' ? fees.pickupFeeCents : fees.standardFeeCents

    // 1. Lock + validate animals, compute subtotal from DB prices.
    let subtotal = 0
    const animals: { id: string; code: string; name: string; priceCents: number }[] = []
    for (const id of animalIds) {
      const aRef = db().collection('animals').doc(id)
      const aSnap = await tx.get(aRef)
      if (!aSnap.exists) throw new HttpsError('not-found', `Animal ${id} not found.`)
      const a = aSnap.data()!
      if (a.status !== 'available' || a.published !== true) {
        throw new HttpsError('failed-precondition', `${a.animalCode} is not available.`)
      }
      subtotal += a.priceCents
      animals.push({ id, code: a.animalCode, name: a.name, priceCents: a.priceCents })
    }

    // 2a. Optional coupon validated inside the transaction.
    let discount = 0
    const couponCode = typeof d.couponCode === 'string' ? d.couponCode.trim().toUpperCase() : ''
    if (couponCode) {
      const cSnap = await tx.get(
        db().collection('coupons').where('code', '==', couponCode).where('active', '==', true).limit(1),
      )
      if (cSnap.empty) throw new HttpsError('failed-precondition', 'Invalid or expired coupon.')
      const disc = (await tx.get(db().collection('discounts').doc(cSnap.docs[0].data().discountId))).data()
      if (!disc?.active) throw new HttpsError('failed-precondition', 'Promotion inactive.')
      if (disc.minSpendCents && subtotal < disc.minSpendCents) {
        throw new HttpsError('failed-precondition', 'Coupon minimum spend not met.')
      }
      discount = disc.type === 'percentage'
        ? Math.round(subtotal * disc.value / 100)
        : Math.min(disc.value ?? 0, subtotal)
    }

    // 2b. Auto discounts that apply to all items.
    const discountsSnap = await tx.get(
      db().collection('discounts').where('active', '==', true).where('appliesTo', '==', 'all'),
    )
    for (const doc of discountsSnap.docs) {
      const disc = doc.data()
      if (disc.minSpendCents && subtotal < disc.minSpendCents) continue
      if (disc.minItems && animals.length < disc.minItems) continue
      if (disc.maxRedemptions && (disc.timesRedeemed ?? 0) >= disc.maxRedemptions) continue
      const amount = disc.type === 'percentage'
        ? Math.round(subtotal * (disc.value ?? 0) / 100)
        : Math.min(disc.value ?? 0, subtotal)
      discount += amount
    }
    discount = Math.min(discount, subtotal)

    const total = subtotal - discount + deliveryFee

    // 3. POD commitment fee split from businessSettings.
    let podPct = 0, podFee = 0, podBalance = 0
    if (paymentMethod === 'pod') {
      const cfg = await tx.get(db().collection('businessSettings').doc('podCommitmentPct'))
      podPct = cfg.exists ? Number(cfg.data()!.value ?? 20) : 20
      podFee = Math.round(total * podPct / 100)
      podBalance = total - podFee
    }

    // 4. Create order + items + order-level reservations.
    const oRef = db().collection('orders').doc()
    const orderCode = 'PM-ORD-' + Date.now().toString(36).toUpperCase()
    tx.set(oRef, {
      orderCode, customerId: uid, status: 'pending_payment',
      subtotalCents: subtotal, discountCents: discount,
      deliveryFeeCents: deliveryFee, totalCents: total, currency: 'USD',
      paymentMethod, deliveryMethod,
      podCommitmentPct: podPct || null, podCommitmentCents: podFee || null,
      podBalanceCents: podBalance || null,
      recipientName: d.recipientName ?? null, email: d.email ?? null,
      phone: d.phone ?? null, notes: d.notes ?? null,
      addressId: d.addressId ?? null,
      deliveryAddress: d.deliveryAddress && typeof d.deliveryAddress === 'object' ? {
        recipient: String(d.deliveryAddress.recipient ?? '').slice(0, 120),
        country: String(d.deliveryAddress.country ?? '').slice(0, 4),
        region: String(d.deliveryAddress.region ?? '').slice(0, 80),
        street: String(d.deliveryAddress.street ?? '').slice(0, 200),
        city: String(d.deliveryAddress.city ?? '').slice(0, 80),
        postal: String(d.deliveryAddress.postal ?? '').slice(0, 20),
        landmark: String(d.deliveryAddress.landmark ?? '').slice(0, 200),
        instructions: String(d.deliveryAddress.instructions ?? '').slice(0, 500),
        lat: typeof d.deliveryAddress.lat === 'number' ? d.deliveryAddress.lat : null,
        lng: typeof d.deliveryAddress.lng === 'number' ? d.deliveryAddress.lng : null,
      } : null,
      couponCode: couponCode || null,
      idempotencyKey: idem,
      placedAt: FieldValue.serverTimestamp(),
      summary: { orderId: oRef.id, orderCode, subtotalCents: subtotal,
        discountCents: discount, deliveryFeeCents: deliveryFee, totalCents: total },
    })
    for (const a of animals) {
      tx.set(oRef.collection('items').doc(), {
        animalId: a.id, animalCode: a.code, name: a.name,
        unitPriceCents: a.priceCents, finalPriceCents: a.priceCents,
      })
      tx.set(db().collection('inventoryReservations').doc(), {
        animalId: a.id, customerId: uid, orderId: oRef.id, status: 'active',
        createdAt: FieldValue.serverTimestamp(),
        expiresAt: Timestamp.fromMillis(Date.now() + 60 * 60_000),
      })
      tx.update(db().collection('animals').doc(a.id),
        { status: 'reserved', updatedAt: FieldValue.serverTimestamp() })
    }
    return { orderId: oRef.id, orderCode, subtotalCents: subtotal,
      discountCents: discount, deliveryFeeCents: deliveryFee, totalCents: total }
  })

  await audit(uid, 'create_order', 'orders', result.orderId, { orderCode: result.orderCode, totalCents: result.totalCents })
  return result
})

// ------------------------------------------------------------- cancelOrder
export const cancelOrder = onCall(async (req) => {
  const uid = requireAuth(req)
  const orderId = requireString(req.data?.orderId, 'orderId')

  await db().runTransaction(async (tx) => {
    const oRef = db().collection('orders').doc(orderId)
    const oSnap = await tx.get(oRef)
    if (!oSnap.exists) throw new HttpsError('not-found', 'Order not found.')
    const order = oSnap.data()!
    const canManage = req.auth?.token?.superAdmin || req.auth?.token?.orderManager
    if (order.customerId !== uid && !canManage) {
      throw new HttpsError('permission-denied', 'Not your order.')
    }
    if (['delivered', 'cancelled', 'refunded'].includes(order.status)) {
      throw new HttpsError('failed-precondition', `Cannot cancel order in status ${order.status}.`)
    }
    tx.update(oRef, { status: 'cancelled', cancelledAt: FieldValue.serverTimestamp() })
    tx.set(oRef.collection('statusHistory').doc(), {
      from: order.status, to: 'cancelled', by: uid,
      at: FieldValue.serverTimestamp(),
    })
    // Restore animals to available.
    const items = await tx.get(oRef.collection('items'))
    for (const item of items.docs) {
      const aRef = db().collection('animals').doc(item.data().animalId)
      const aSnap = await tx.get(aRef)
      if (aSnap.exists && aSnap.data()!.status === 'reserved') {
        tx.update(aRef, { status: 'available', updatedAt: FieldValue.serverTimestamp() })
      }
    }
    const res = await tx.get(
      db().collection('inventoryReservations').where('orderId', '==', orderId).where('status', '==', 'active'),
    )
    for (const r of res.docs) tx.update(r.ref, { status: 'released', releasedAt: FieldValue.serverTimestamp() })
  })
  await audit(uid, 'cancel_order', 'orders', orderId)
  return { ok: true }
})

// ----------------------------------------------------- verifyMedicalRecord
export const verifyMedicalRecord = onCall(async (req) => {
  requireRole(req, ['veterinarian', 'superAdmin', 'storeManager'])
  const uid = requireAuth(req)
  const animalId = requireString(req.data?.animalId, 'animalId')
  const recordId = requireString(req.data?.recordId, 'recordId')
  const approve = req.data?.approve === true
  const reason = typeof req.data?.reason === 'string' ? req.data.reason.slice(0, 500) : null

  const ref = db().collection('animals').doc(animalId)
    .collection('medicalRecords').doc(recordId)
  await ref.update({
    status: approve ? 'verified' : 'rejected',
    verifiedBy: uid, verifiedAt: FieldValue.serverTimestamp(),
    ...(approve ? {} : { rejectionReason: reason }),
  })
  await audit(uid, approve ? 'verify_medical' : 'reject_medical', 'medicalRecords', recordId, { animalId })
  return { ok: true }
})

// ------------------------------------------- generateMedicalDocumentAccess
// Returns a short-lived signed URL for a private medical document after
// checking role or purchase + verification status.
export const generateMedicalDocumentAccess = onCall(async (req) => {
  const uid = requireAuth(req)
  const animalId = requireString(req.data?.animalId, 'animalId')
  const storagePath = requireString(req.data?.storagePath, 'storagePath')

  const staff = ['superAdmin', 'storeManager', 'veterinarian']
    .some((r) => req.auth?.token?.[r] === true)
  let allowed = staff

  if (!allowed) {
    // Customer must have purchased this animal, and its medical record must
    // be verified with a customer-visible document.
    const purchased = await db().collectionGroup('items')
      .where('animalId', '==', animalId).limit(10).get()
    for (const item of purchased.docs) {
      const order = await item.ref.parent.parent!.get()
      if (order.data()?.customerId === uid) { allowed = true; break }
    }
    if (allowed) {
      const rec = await db().collection('animals').doc(animalId)
        .collection('medicalRecords').where('status', '==', 'verified').limit(1).get()
      if (rec.empty) allowed = false
    }
  }
  if (!allowed) throw new HttpsError('permission-denied', 'Not authorised for this document.')
  if (!storagePath.startsWith(`medical-docs/${animalId}/`)) {
    throw new HttpsError('invalid-argument', 'Invalid storage path.')
  }

  const [url] = await getStorage().bucket().file(storagePath).getSignedUrl({
    action: 'read', expires: Date.now() + 5 * 60_000,
  })
  await audit(uid, 'access_medical_doc', 'storage', animalId, { storagePath })
  return { url, expiresInSec: 300 }
})

// ------------------------------------------------------------ assignStaffRole
export const assignStaffRole = onCall(async (req) => {
  requireRole(req, ['superAdmin'])
  const uid = requireAuth(req)
  const targetUid = requireString(req.data?.uid, 'uid')
  const roles = (Array.isArray(req.data?.roles) ? req.data.roles : [])
    .filter((r: unknown): r is StaffRole =>
      ['superAdmin', 'storeManager', 'veterinarian', 'orderManager', 'financeManager', 'deliveryManager']
        .includes(r as StaffRole))
  await setStaffClaims(targetUid, roles)
  await db().collection('staff').doc(targetUid).set({
    roles, assignedBy: uid, updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true })
  await audit(uid, 'assign_staff_role', 'staff', targetUid, { roles })
  return { ok: true }
})

// ---------------------------------------------------------- calculateDiscount
export const calculateDiscount = onCall(async (req) => {
  requireAuth(req)
  const code = requireString(req.data?.couponCode, 'couponCode')
  const subtotal = Number(req.data?.subtotalCents)
  if (!Number.isFinite(subtotal) || subtotal < 0) {
    throw new HttpsError('invalid-argument', 'subtotalCents must be a non-negative number.')
  }
  const snap = await db().collection('coupons').where('code', '==', code.toUpperCase())
    .where('active', '==', true).limit(1).get()
  if (snap.empty) throw new HttpsError('not-found', 'Invalid or expired coupon.')
  const disc = (await db().collection('discounts').doc(snap.docs[0].data().discountId).get()).data()
  if (!disc?.active) throw new HttpsError('failed-precondition', 'Promotion inactive.')
  if (disc.minSpendCents && subtotal < disc.minSpendCents) {
    throw new HttpsError('failed-precondition', 'Minimum spend not met.')
  }
  const discount = disc.type === 'percentage'
    ? Math.round(subtotal * disc.value / 100)
    : Math.min(disc.value, subtotal)
  return { discountCents: discount, discountId: snap.docs[0].data().discountId }
})
