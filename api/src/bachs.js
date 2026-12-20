// Bachs payment gateway client + webhook signature verification.
// Spec verified against https://docs.bachs.io (REST v1):
//   - POST /v1/checkout-sessions  → hosted checkout, returns checkout_url
//   - GET  /v1/checkout-sessions/{id}
//   - POST /v1/refunds
//   - Money: decimal string in major units ("29.00"), never minor units.
//   - Webhook: X-Bachs-Signature-V2 "t={ts},v1={hmac-sha256-hex(t + '.' + raw_body)}",
//     300s tolerance, accept if ANY v1= matches (secret rotation).

const enc = new TextEncoder()

// env.BACHS_RESOLVED is injected by withBachsEnv() (integrations.js) and
// selects sandbox vs live credentials. Default: sandbox.
const bKey = (env) => env.BACHS_RESOLVED?.apiKey ?? env.BACHS_API_KEY
export const bachsBase = (env) =>
  (env.BACHS_RESOLVED?.baseUrl || env.BACHS_BASE_URL || 'https://sandbox-api.bachs.io').replace(/\/$/, '')

/** Firestore stores integer cents; Bachs wants a decimal string. */
export const centsToDecimal = (cents) =>
  `${Math.floor(cents / 100)}.${String(Math.abs(cents) % 100).padStart(2, '0')}`

export const decimalToCents = (s) => {
  const m = /^-?\d+(\.\d{1,2})?$/.exec(String(s).trim())
  if (!m) return null
  return Math.round(Number(s) * 100)
}

async function bachsRequest(env, method, path, { body, idempotencyKey } = {}) {
  if (!bKey(env)) throw new Error('BACHS_API_KEY is not configured.')
  const res = await fetch(`${bachsBase(env)}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${bKey(env)}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey.slice(0, 255) } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const e = new Error(data.detail ?? `Bachs request failed (${res.status})`)
    e.status = res.status === 409 ? 409 : 502
    e.bachs = data
    throw e
  }
  return data
}

export function createCheckoutSession(env, { amountCents, currency, reference, successUrl, cancelUrl, customer, idempotencyKey }) {
  return bachsRequest(env, 'POST', '/v1/checkout-sessions', {
    idempotencyKey,
    body: {
      pricing: { currency, amount: centsToDecimal(amountCents) },
      reference,
      success_url: successUrl,
      cancel_url: cancelUrl,
      ...(customer?.email ? { customer: { email: customer.email, name: customer.name } } : {}),
    },
  })
}

export const getCheckoutSession = (env, checkoutId) =>
  bachsRequest(env, 'GET', `/v1/checkout-sessions/${encodeURIComponent(checkoutId)}`)

export const createRefund = (env, { chargeId, reference, amountCents, reason, idempotencyKey }) =>
  bachsRequest(env, 'POST', '/v1/refunds', {
    idempotencyKey,
    body: {
      charge_id: chargeId,
      reference,
      ...(amountCents != null ? { amount: centsToDecimal(amountCents) } : {}),
      ...(reason ? { reason } : {}),
    },
  })

// ---------------------------------------------------------- webhook verify
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
const timingSafeEq = (a, b) => a.length === b.length && a.split('').reduce((d, c, i) => d | (c.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0

async function hmacHex(secret, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(msg)))
}

/**
 * Verify an `X-Bachs-Signature-V2` (or legacy `X-Bachs-Signature`) header.
 * rawBody must be the exact request body string — never re-serialized JSON.
 */
export async function verifyWebhookSignature(secret, rawBody, { v2, timestamp, signature }, toleranceSec = 300) {
  if (!secret) return false
  if (v2) {
    const parts = Object.fromEntries(v2.split(',').map((p) => p.split('=', 2)))
    const t = Number(parts.t)
    const sigs = v2.split(',').filter((p) => p.startsWith('v1=')).map((p) => p.slice(3))
    if (!Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > toleranceSec || !sigs.length) return false
    const expected = await hmacHex(secret, `${t}.${rawBody}`)
    return sigs.some((s) => timingSafeEq(expected, s))
  }
  if (timestamp && signature) {
    const t = Number(timestamp)
    if (!Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > toleranceSec) return false
    return timingSafeEq(await hmacHex(secret, `${t}.${rawBody}`), signature)
  }
  return false
}
