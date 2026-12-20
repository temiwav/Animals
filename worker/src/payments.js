// Bachs payment handlers — Postgres persistence via PostgREST + RPC.
// Money stays integer cents; converted to Bachs decimal strings at the
// boundary. Webhook + server-side session verification are the ONLY paths
// that can mark a payment successful — never client claims.

import { ApiError } from './jwt.js'
import { dbGet, dbInsert, dbPatch, dbRpc, dbWhere, rid } from './db.js'
import { str } from './validate.js'
import { audit, requireRole } from './handlers.js'
import { createCheckoutSession, getCheckoutSession, createRefund, verifyWebhookSignature, decimalToCents } from './bachs.js'
import { withBachsEnv } from './integrations.js'

const CURRENCY = 'USD'

const payableCents = (order) =>
  order.paymentMethod === 'pod' ? order.podCommitmentCents : order.totalCents

const publicTx = (t) => ({
  reference: t.reference, status: t.status, amountCents: t.amountCents,
  currency: t.currency, kind: t.kind, checkoutId: t.checkoutId ?? null,
  chargeId: t.chargeId ?? null, updatedAt: t.updatedAt ?? null,
})

// -------------------------------------------------------- initializePayment
export async function initializePayment(env0, auth, body) {
  const env = await withBachsEnv(env0)
  const orderId = str(body?.orderId, 'orderId')
  const o = await dbGet(env, 'orders', orderId)
  if (!o) throw new ApiError(404, 'Order not found.')
  if (o.customerId !== auth.uid) throw new ApiError(403, 'Not your order.')
  if (o.paymentStatus === 'paid' || o.paymentStatus === 'partially_paid') {
    throw new ApiError(409, 'Order is already paid.')
  }
  if (o.status !== 'pending_payment') {
    throw new ApiError(409, `Order cannot be paid in status "${o.status}".`)
  }
  const amountCents = payableCents(o)
  if (!Number.isInteger(amountCents) || amountCents <= 0) throw new ApiError(409, 'Order has no payable amount.')

  // Idempotent init: reuse a live pending session for this order.
  const existing = await dbWhere(env, 'transactions', 'orderId', orderId, `status=eq.processing&limit=1`)
  if (existing.length && existing[0].checkoutUrl) {
    return { checkoutUrl: existing[0].checkoutUrl, reference: existing[0].reference, reused: true }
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

  await dbInsert(env, 'transactions', {
    id: txId, reference: txId, orderId, orderCode: o.orderCode, customerId: auth.uid,
    gateway: 'bachs', checkoutId: session.checkout_id, checkoutUrl: session.checkout_url,
    chargeId: null, amountCents, currency: CURRENCY,
    kind: o.paymentMethod === 'pod' ? 'pod_commitment' : 'full',
    status: 'processing', gatewayMeta: { sessionStatus: session.status },
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  })
  await audit(env, auth.uid, 'initialize_payment', 'transactions', txId, { orderId, amountCents })
  return { checkoutUrl: session.checkout_url, reference: txId }
}

/** Shared fulfilment — idempotent + atomic via rpc_fulfill_payment. */
async function markTransactionSuccessful(env, txRow, { chargeId, amountDecimal, eventId }) {
  const paidCents = decimalToCents(amountDecimal)
  if (paidCents == null) throw new ApiError(409, 'Unparseable amount from gateway.')
  const result = await dbRpc(env, 'rpc_fulfill_payment', {
    p_tx_id: txRow.id, p_charge_id: chargeId ?? null,
    p_amount_cents: paidCents, p_event_id: eventId ?? null,
  })
  await audit(env, 'system', 'payment_success', 'transactions', txRow.id, { chargeId, eventId })
  const o = await dbGet(env, 'orders', txRow.orderId).catch(() => null)
  if (o?.email) queueEmail(env, { kind: 'payment-success', to: o.email, orderId: txRow.orderId, order: o, tx: { ...txRow, amountCents: paidCents } }).catch(() => {})
  return result
}

async function loadTransactionForSession(env, session) {
  if (session.reference) {
    const t = await dbGet(env, 'transactions', session.reference)
    if (t && t.checkoutId === session.checkout_id) return t
  }
  const byChk = await dbWhere(env, 'transactions', 'checkoutId', session.checkout_id, 'limit=1')
  return byChk[0] ?? null
}

// ------------------------------------------------------------ verifyPayment
export async function verifyPayment(env0, auth, body) {
  const env = await withBachsEnv(env0)
  const checkoutId = str(body?.checkoutId, 'checkoutId')
  const session = await getCheckoutSession(env, checkoutId)
  const tx = await loadTransactionForSession(env, session)
  if (!tx) throw new ApiError(404, 'Unknown payment session.')
  if (tx.customerId !== auth.uid) throw new ApiError(403, 'Not your payment.')

  const charge = session.charge
  if (tx.status === 'successful') return { status: 'successful', ...publicTx(tx) }
  if (charge?.status === 'SUCCEEDED') {
    if (charge.currency !== tx.currency) throw new ApiError(409, 'Currency mismatch.')
    await markTransactionSuccessful(env, tx, { chargeId: charge.charge_id ?? charge.id, amountDecimal: charge.amount })
    const t = await dbGet(env, 'transactions', tx.id)
    return { status: 'successful', ...publicTx(t) }
  }
  return { status: tx.status, sessionStatus: session.status, ...publicTx(tx) }
}

// ----------------------------------------------------------- getPaymentStatus
export async function getPaymentStatus(env, auth, body) {
  const orderId = str(body?.orderId, 'orderId')
  const order = await dbGet(env, 'orders', orderId)
  if (!order) throw new ApiError(404, 'Order not found.')
  if (order.customerId !== auth.uid) throw new ApiError(403, 'Not your order.')
  const txs = await dbWhere(env, 'transactions', 'orderId', orderId, 'order=createdAt.desc&limit=20')
  return {
    orderId, orderCode: order.orderCode,
    paymentStatus: order.paymentStatus, orderStatus: order.status,
    transactions: txs.map(publicTx),
  }
}

// ------------------------------------------------------------ bachsWebhook
// Public route — authenticity comes from the HMAC signature, not user auth.
export async function bachsWebhook(request, env0) {
  const env = await withBachsEnv(env0)
  const secrets = env.BACHS_RESOLVED?.webhookSecrets ?? [env.BACHS_WEBHOOK_SECRET].filter(Boolean)
  if (!secrets.length) return new Response('Webhook not configured', { status: 503 })
  const rawBody = await request.text()
  const hdrs = {
    v2: request.headers.get('X-Bachs-Signature-V2'),
    timestamp: request.headers.get('X-Bachs-Timestamp'),
    signature: request.headers.get('X-Bachs-Signature'),
  }
  let ok = false
  for (const s of secrets) { if (await verifyWebhookSignature(s, rawBody, hdrs)) { ok = true; break } }
  if (!ok) return new Response('Invalid signature', { status: 400 })

  let event
  try { event = JSON.parse(rawBody) } catch { return new Response('Invalid payload', { status: 400 }) }
  if (!event?.id || !event?.type) return new Response('Invalid payload', { status: 400 })

  // Durable dedupe — PK conflict means already processed.
  if (await dbGet(env, 'webhook_events', event.id)) return new Response(null, { status: 200 })
  try {
    await dbInsert(env, 'webhook_events', { id: event.id, type: event.type, payload: event, receivedAt: new Date().toISOString() })
  } catch {
    return new Response(null, { status: 200 }) // race → already recorded
  }

  try {
    const d = event.data ?? {}
    if (event.type === 'collection.succeeded' ||
        (event.type === 'checkout.completed' && d.payment_status === 'paid')) {
      const tx = d.checkout_id
        ? (await dbWhere(env, 'transactions', 'checkoutId', d.checkout_id, 'limit=1'))[0]
        : null
      if (tx && tx.status !== 'successful') {
        if (d.currency && d.currency !== tx.currency) throw new ApiError(409, 'Currency mismatch.')
        await markTransactionSuccessful(env, tx, { chargeId: d.charge_id, amountDecimal: d.amount, eventId: event.id })
      }
    } else if (event.type === 'collection.failed') {
      const tx = d.checkout_id
        ? (await dbWhere(env, 'transactions', 'checkoutId', d.checkout_id, 'limit=1'))[0]
        : null
      if (tx) {
        const o = await dbGet(env, 'orders', tx.orderId).catch(() => null)
        if (o?.email) queueEmail(env, { kind: 'payment-failed', to: o.email, orderId: tx.orderId, order: o }).catch(() => {})
      }
      if (tx && tx.status === 'processing') {
        await dbPatch(env, 'transactions', `id=eq.${tx.id}`, { status: 'failed', updatedAt: new Date().toISOString() })
        // Animal stays 'reserved' — cron expiry or cancelOrder releases it.
      }
    } else if (event.type === 'refund.paid') {
      const tx = d.charge_id
        ? (await dbWhere(env, 'transactions', 'chargeId', d.charge_id, 'limit=1'))[0]
        : null
      if (tx) {
        const full = d.refunded_amount && decimalToCents(d.refunded_amount) >= tx.amountCents
        await dbPatch(env, 'transactions', `id=eq.${tx.id}`, {
          status: full ? 'refunded' : 'partially_refunded',
          refundStatus: 'refunded', updatedAt: new Date().toISOString(),
        })
      }
    }
  } catch (e) {
    console.error(`webhook ${event.id} (${event.type}) failed`, e)
    return new Response('Handler failed', { status: 500 })
  }
  return new Response(null, { status: 200 })
}

// ------------------------------------------------------------- refundPayment
export async function refundPayment(env0, auth, body) {
  const env = await withBachsEnv(env0)
  requireRole(auth, ['superAdmin', 'financeManager'])
  const transactionId = str(body?.transactionId, 'transactionId')
  const reason = str(body?.reason, 'reason', { required: false, max: 200 })
  const amountCents = body?.amountCents == null ? null : Number(body.amountCents)
  if (amountCents != null && (!Number.isInteger(amountCents) || amountCents <= 0)) {
    throw new ApiError(400, 'amountCents must be a positive integer.')
  }
  const t = await dbGet(env, 'transactions', transactionId)
  if (!t) throw new ApiError(404, 'Transaction not found.')
  if (t.status !== 'successful') throw new ApiError(409, 'Only successful payments can be refunded.')
  if (!t.chargeId) throw new ApiError(409, 'Transaction has no charge to refund.')

  const refund = await createRefund(env, {
    chargeId: t.chargeId, reference: `refund_${rid()}`,
    amountCents, reason, idempotencyKey: `refund-${transactionId}`,
  })
  await audit(env, auth.uid, 'refund_payment', 'transactions', transactionId, { refundId: refund.refund_id, amountCents })
  const o = await dbGet(env, 'orders', t.orderId).catch(() => null)
  if (o?.email) queueEmail(env, { kind: 'refund', to: o.email, orderId: t.orderId, order: o, tx: { amountCents: amountCents ?? t.amountCents } }).catch(() => {})
  return { refundId: refund.refund_id, status: refund.status }
}
