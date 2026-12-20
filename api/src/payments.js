// Phase 5 — Bachs payment handlers.
// Money stays integer cents in Firestore; converted to Bachs decimal strings
// at the boundary. Webhook + return-URL verification are the ONLY paths that
// can mark a payment successful — never client claims.

import { ApiError } from './jwt.js'
import { getDoc, listWhere, runTransaction, w, where } from './firestore.js'
import { str } from './validate.js'
import { audit, requireRole } from './handlers.js'
import { createCheckoutSession, getCheckoutSession, createRefund, verifyWebhookSignature, decimalToCents } from './bachs.js'

const rid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20)
const CURRENCY = 'USD'

const payableCents = (order) =>
  order.paymentMethod === 'pod' ? order.podCommitmentCents : order.totalCents

const publicTx = (t) => ({
  reference: t.reference, status: t.status, amountCents: t.amountCents,
  currency: t.currency, kind: t.kind, checkoutId: t.checkoutId ?? null,
  chargeId: t.chargeId ?? null, updatedAt: t.updatedAt ?? null,
})

// -------------------------------------------------------- initializePayment
export async function initializePayment(env, auth, body) {
  const orderId = str(body?.orderId, 'orderId')
  const order = await getDoc(env, `orders/${orderId}`)
  if (!order.exists) throw new ApiError(404, 'Order not found.')
  if (order.data.customerId !== auth.uid) throw new ApiError(403, 'Not your order.')
  const o = order.data
  if (o.paymentStatus === 'paid' || o.paymentStatus === 'partially_paid') {
    throw new ApiError(409, 'Order is already paid.')
  }
  if (!['pending_payment'].includes(o.status)) {
    throw new ApiError(409, `Order cannot be paid in status "${o.status}".`)
  }
  const amountCents = payableCents(o)
  if (!Number.isInteger(amountCents) || amountCents <= 0) throw new ApiError(409, 'Order has no payable amount.')

  // Idempotent init: reuse a live pending session for this order.
  const existing = await listWhere(env, 'transactions',
    [where.eq('orderId', orderId), where.eq('status', 'processing')], 1)
  if (existing.length && existing[0].data.checkoutUrl) {
    return { checkoutUrl: existing[0].data.checkoutUrl, reference: existing[0].data.reference, reused: true }
  }

  const origin = (env.FRONTEND_ORIGIN ?? 'http://localhost:5173').split(',')[0].trim()
  const txId = rid()
  const session = await createCheckoutSession(env, {
    amountCents, currency: CURRENCY, reference: txId,
    successUrl: `${origin}/payment/return`,
    cancelUrl: `${origin}/orders`,
    customer: { email: o.email ?? auth.email, name: o.recipientName },
    idempotencyKey: `init-${orderId}`,
  })
  if (!session.checkout_url) throw new ApiError(502, 'Payment gateway did not return a checkout URL.')

  const wset = w.set(env, `transactions/${txId}`, {
    reference: txId, orderId, orderCode: o.orderCode, customerId: auth.uid,
    gateway: 'bachs', checkoutId: session.checkout_id, checkoutUrl: session.checkout_url,
    chargeId: null, amountCents, currency: CURRENCY,
    kind: o.paymentMethod === 'pod' ? 'pod_commitment' : 'full',
    status: 'processing', gatewayMeta: { sessionStatus: session.status },
    createdAt: new Date(), updatedAt: new Date(), verifiedAt: null,
    refundStatus: null,
  })
  const { serviceAccountToken } = await import('./jwt.js')
  await fetch(`https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents:commit`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await serviceAccountToken(env)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ writes: [wset] }),
  })
  await audit(env, auth.uid, 'initialize_payment', 'transactions', txId, { orderId, amountCents })
  return { checkoutUrl: session.checkout_url, reference: txId }
}

/** Shared fulfillment — idempotent, atomic, callable from webhook or verify. */
async function markTransactionSuccessful(env, txDoc, { chargeId, amountDecimal, currency, eventId }) {
  const txId = txDoc.id
  const paidCents = decimalToCents(amountDecimal)
  if (paidCents == null || paidCents !== txDoc.data.amountCents) {
    throw new ApiError(409, `Amount mismatch: expected ${txDoc.data.amountCents} cents.`)
  }
  if (currency !== txDoc.data.currency) throw new ApiError(409, `Currency mismatch: expected ${txDoc.data.currency}.`)

  await runTransaction(env, async (tx) => {
    const t = await getDoc(env, `transactions/${txId}`, tx.transaction)
    if (!t.exists) throw new ApiError(404, 'Transaction not found.')
    if (t.data.status === 'successful') return null // idempotent

    const o = await getDoc(env, `orders/${t.data.orderId}`, tx.transaction)
    if (!o.exists) throw new ApiError(404, 'Order not found.')

    const now = new Date()
    const paid = t.data.kind === 'pod_commitment' ? 'partially_paid' : 'paid'
    tx.writes.push(
      w.update(env, `transactions/${txId}`, {
        status: 'successful', chargeId: chargeId ?? t.data.chargeId, eventId: eventId ?? null,
        verifiedAt: now, updatedAt: now,
      }),
      w.update(env, `orders/${t.data.orderId}`, {
        paymentStatus: paid, status: 'confirmed', paidAt: now, updatedAt: now,
        amountPaidCents: (o.data.amountPaidCents ?? 0) + t.data.amountCents,
      }),
      w.set(env, `orders/${t.data.orderId}/statusHistory/${rid()}`, {
        from: o.data.status, to: 'confirmed', by: 'bachs', note: `Payment verified (${t.data.kind})`, at: now,
      }),
    )
    // reserved → sold, only for THIS order's items.
    const items = await listWhere(env, 'inventoryReservations',
      [where.eq('orderId', t.data.orderId), where.eq('status', 'active')], 50, tx.transaction)
    for (const r of items) {
      tx.writes.push(
        w.update(env, `inventoryReservations/${r.id}`, { status: 'fulfilled', updatedAt: now }),
        w.update(env, `animals/${r.data.animalId}`, { status: 'sold', updatedAt: now }),
      )
    }
    return null
  })
  await audit(env, 'system', 'payment_success', 'transactions', txId, { chargeId, eventId })
}

async function loadTransactionForSession(env, session) {
  // Find our transaction by checkoutId (authoritative) falling back to reference.
  const ref = session.reference
  if (ref) {
    const t = await getDoc(env, `transactions/${ref}`)
    if (t.exists && t.data.checkoutId === session.checkout_id) return t
  }
  const byChk = await listWhere(env, 'transactions', [where.eq('checkoutId', session.checkout_id)], 1)
  return byChk[0] ?? null
}

// ------------------------------------------------------------ verifyPayment
// Called by the success-redirect page. Reads the session server-side and
// fulfils if Bachs reports success — the redirect alone proves nothing.
export async function verifyPayment(env, auth, body) {
  const checkoutId = str(body?.checkoutId, 'checkoutId')
  const session = await getCheckoutSession(env, checkoutId)
  const txDoc = await loadTransactionForSession(env, session)
  if (!txDoc) throw new ApiError(404, 'Unknown payment session.')
  if (txDoc.data.customerId !== auth.uid) throw new ApiError(403, 'Not your payment.')

  const charge = session.charge
  if (txDoc.data.status === 'successful') return { status: 'successful', ...publicTx(txDoc.data) }
  if (charge?.status === 'SUCCEEDED') {
    await markTransactionSuccessful(env, txDoc, {
      chargeId: charge.charge_id ?? charge.id, amountDecimal: charge.amount, currency: charge.currency,
    })
    const t = await getDoc(env, `transactions/${txDoc.id}`)
    return { status: 'successful', ...publicTx(t.data) }
  }
  return { status: txDoc.data.status, sessionStatus: session.status, ...publicTx(txDoc.data) }
}

// ----------------------------------------------------------- getPaymentStatus
export async function getPaymentStatus(env, auth, body) {
  const orderId = str(body?.orderId, 'orderId')
  const order = await getDoc(env, `orders/${orderId}`)
  if (!order.exists) throw new ApiError(404, 'Order not found.')
  if (order.data.customerId !== auth.uid) throw new ApiError(403, 'Not your order.')
  const txs = await listWhere(env, 'transactions', [where.eq('orderId', orderId)], 20)
  return {
    orderId, orderCode: order.data.orderCode,
    paymentStatus: order.data.paymentStatus, orderStatus: order.data.status,
    transactions: txs.map((t) => publicTx(t.data)),
  }
}

// ------------------------------------------------------------ bachsWebhook
// Public route — authenticity comes from the HMAC signature, not Firebase auth.
export async function bachsWebhook(request, env) {
  if (!env.BACHS_WEBHOOK_SECRET) return new Response('Webhook not configured', { status: 503 })
  const rawBody = await request.text()
  const ok = await verifyWebhookSignature(env.BACHS_WEBHOOK_SECRET, rawBody, {
    v2: request.headers.get('X-Bachs-Signature-V2'),
    timestamp: request.headers.get('X-Bachs-Timestamp'),
    signature: request.headers.get('X-Bachs-Signature'),
  })
  if (!ok) return new Response('Invalid signature', { status: 400 })

  let event
  try { event = JSON.parse(rawBody) } catch { return new Response('Invalid payload', { status: 400 }) }
  if (!event?.id || !event?.type) return new Response('Invalid payload', { status: 400 })

  // Durable dedupe before acting.
  const seen = await getDoc(env, `webhookEvents/${event.id}`)
  if (seen.exists) return new Response(null, { status: 200 })
  const { serviceAccountToken } = await import('./jwt.js')
  const { docName, toFields } = await import('./firestore.js')
  await fetch(`https://firestore.googleapis.com/v1/${docName(env, `webhookEvents/${event.id}`)}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${await serviceAccountToken(env)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: toFields({ type: event.type, receivedAt: new Date() }) }),
  })

  try {
    const d = event.data ?? {}
    if (event.type === 'collection.succeeded' ||
        (event.type === 'checkout.completed' && d.payment_status === 'paid')) {
      const txDoc = d.checkout_id
        ? (await listWhere(env, 'transactions', [where.eq('checkoutId', d.checkout_id)], 1))[0]
        : null
      if (txDoc && txDoc.data.status !== 'successful') {
        await markTransactionSuccessful(env, txDoc, { chargeId: d.charge_id, amountDecimal: d.amount, currency: d.currency, eventId: event.id })
      }
    } else if (event.type === 'collection.failed') {
      const txDoc = d.checkout_id
        ? (await listWhere(env, 'transactions', [where.eq('checkoutId', d.checkout_id)], 1))[0]
        : null
      if (txDoc && txDoc.data.status === 'processing') {
        const { docName: dn } = await import('./firestore.js')
        await fetch(`https://firestore.googleapis.com/v1/${dn(env, `transactions/${txDoc.id}`)}?updateMask.fieldPaths=status&updateMask.fieldPaths=updatedAt`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${await serviceAccountToken(env)}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ fields: toFields({ status: 'failed', updatedAt: new Date() }) }),
        })
        // Animal stays 'reserved' — cron expiry or cancelOrder releases it;
        // a failed payment never marks it sold.
      }
    } else if (event.type === 'refund.paid') {
      const txDoc = d.charge_id
        ? (await listWhere(env, 'transactions', [where.eq('chargeId', d.charge_id)], 1))[0]
        : null
      if (txDoc) {
        const { docName: dn } = await import('./firestore.js')
        const full = d.refunded_amount && decimalToCents(d.refunded_amount) >= txDoc.data.amountCents
        await fetch(`https://firestore.googleapis.com/v1/${dn(env, `transactions/${txDoc.id}`)}?updateMask.fieldPaths=status&updateMask.fieldPaths=refundStatus&updateMask.fieldPaths=updatedAt`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${await serviceAccountToken(env)}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ fields: toFields({ status: full ? 'refunded' : 'partially_refunded', refundStatus: 'refunded', updatedAt: new Date() }) }),
        })
      }
    }
    // Other event types are recorded (dedupe doc above) and acknowledged.
  } catch (e) {
    // 5xx → Bachs retries; dedupe doc means a retry after partial success is safe.
    console.error(`webhook ${event.id} (${event.type}) failed`, e)
    return new Response('Handler failed', { status: 500 })
  }
  return new Response(null, { status: 200 })
}

// ------------------------------------------------------------- refundPayment
export async function refundPayment(env, auth, body) {
  requireRole(auth, ['superAdmin', 'financeManager'])
  const transactionId = str(body?.transactionId, 'transactionId')
  const reason = str(body?.reason, 'reason', { required: false, max: 200 })
  const amountRaw = body?.amountCents
  const amountCents = amountRaw == null ? null : Number(amountRaw)
  if (amountCents != null && (!Number.isInteger(amountCents) || amountCents <= 0)) {
    throw new ApiError(400, 'amountCents must be a positive integer.')
  }
  const txDoc = await getDoc(env, `transactions/${transactionId}`)
  if (!txDoc.exists) throw new ApiError(404, 'Transaction not found.')
  const t = txDoc.data
  if (t.status !== 'successful') throw new ApiError(409, 'Only successful payments can be refunded.')
  if (!t.chargeId) throw new ApiError(409, 'Transaction has no charge to refund.')

  const refund = await createRefund(env, {
    chargeId: t.chargeId, reference: `refund_${rid()}`,
    amountCents, reason, idempotencyKey: `refund-${transactionId}`,
  })
  await audit(env, auth.uid, 'refund_payment', 'transactions', transactionId, { refundId: refund.refund_id, amountCents })
  return { refundId: refund.refund_id, status: refund.status }
}
