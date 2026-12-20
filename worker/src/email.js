// Resend transactional email — server-side only. Messages are recorded in
// email_log with a unique dedupeKey so webhook retries never re-send.
// No secrets leave this module; RESEND_API_KEY lives in Worker secrets.

import { dbGet, dbInsert, dbPatch, rid, now, qeq } from './db.js'

const appUrl = (env) =>
  (env.APP_BASE_URL || (env.FRONTEND_ORIGIN ?? 'http://localhost:5173').split(',')[0].trim()).replace(/\/$/, '')

const configured = (env) => Boolean(env.RESEND_API_KEY && env.RESEND_FROM_EMAIL)
export const emailConfigured = configured
export const senderHint = (env) =>
  env.RESEND_FROM_EMAIL ? `${env.RESEND_FROM_NAME ?? 'PawMart'} <${env.RESEND_FROM_EMAIL}>` : null

const money = (c, cur = 'USD') => `${(c / 100).toFixed(2)} ${cur}`

const shell = (title, body) => `<!doctype html><html><body style="margin:0;background:#faf7f0;font-family:Georgia,serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #eee5d8">
<tr><td style="background:#1d5c3f;padding:20px 28px;color:#fff;font-size:20px;font-weight:bold">🐾 PawMart</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 12px;font-size:20px;color:#222">${title}</h1>
${body}
</td></tr>
<tr><td style="padding:16px 28px;color:#8a8378;font-size:12px;border-top:1px solid #eee5d8">
PawMart — premium animal marketplace. Questions? Reply to this email.</td></tr>
</table></td></tr></table></body></html>`

const row = (l, v) => `<tr><td style="padding:6px 0;color:#6b6459;font-size:14px">${l}</td><td style="padding:6px 0;text-align:right;font-size:14px;color:#222">${v}</td></tr>`

function orderSummary(o) {
  return `<table width="100%" cellpadding="0" cellspacing="0" style="margin:12px 0;border-top:1px solid #eee5d8">
    ${row('Order', o.orderCode ?? o.id)}
    ${row('Payment method', o.paymentMethod === 'pod' ? 'Pay on delivery' : 'Online (Bachs)')}
    ${row('Total', money(o.totalCents, o.currency))}
    ${o.paymentMethod === 'pod' ? row('Commitment due now', money(o.podCommitmentCents ?? 0, o.currency)) : ''}
  </table>
  <a href="${appUrlEnv}/orders" style="display:inline-block;background:#e8702a;color:#fff;text-decoration:none;padding:10px 22px;border-radius:10px;font-size:14px">View order</a>`
}

let appUrlEnv = ''

const TEMPLATES = {
  'order-confirmation': (o) => [`Order ${o.orderCode ?? o.id} confirmed`, orderSummary(o)],
  'payment-success': (o, tx) => [`Payment received — ${o.orderCode ?? o.id}`,
    `<p style="font-size:14px;color:#444">We received your payment of <b>${money(tx?.amountCents ?? o.totalCents, o.currency)}</b>.</p>${orderSummary(o)}`],
  'payment-failed': (o) => [`Payment failed — ${o.orderCode ?? o.id}`,
    `<p style="font-size:14px;color:#444">Your payment could not be completed. Your order is reserved for a limited time — you can try again from your orders page.</p>${orderSummary(o)}`],
  'order-status': (o, _t, status) => [`Order ${o.orderCode ?? o.id} — ${status}`,
    `<p style="font-size:14px;color:#444">Status updated to <b>${status}</b>.</p>${orderSummary(o)}`],
  'refund': (o, tx) => [`Refund issued — ${o.orderCode ?? o.id}`,
    `<p style="font-size:14px;color:#444">A refund of <b>${money(tx?.amountCents ?? o.totalCents, o.currency)}</b> has been issued. It may take a few days to reach your account.</p>${orderSummary(o)}`],
  'test': () => ['PawMart Resend test',
    `<p style="font-size:14px;color:#444">This is an admin-triggered test of the Resend integration.</p>`],
}

/** Queue + send. Idempotent on dedupeKey (unique column → retries are no-ops). */
export async function queueEmail(env, { kind, to, orderId, order, tx, status }) {
  if (!configured(env)) return { sent: false, reason: 'not-configured' }
  if (!to) return { sent: false, reason: 'no-recipient' }
  const dedupeKey = `${kind}:${orderId ?? to}`
  if (await dbGet(env, 'email_log', `k-${dedupeKey.replace(/[^a-zA-Z0-9-]/g, '')}`).catch(() => null)) {
    return { sent: false, reason: 'duplicate' }
  }
  appUrlEnv = appUrl(env)
  const [subject, html] = (TEMPLATES[kind] ?? TEMPLATES.test)(order ?? {}, tx, status)
  const id = `k-${dedupeKey.replace(/[^a-zA-Z0-9-]/g, '')}`.slice(0, 64) || rid()
  try {
    await dbInsert(env, 'email_log', {
      id, dedupeKey, kind, to, subject, status: 'pending', orderId: orderId ?? null, createdAt: now(),
    })
  } catch { return { sent: false, reason: 'duplicate' } }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: senderHint(env), to: [to], subject, html,
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.message ?? `Resend ${res.status}`)
    await dbPatch(env, 'email_log', qeq('id', id), { status: 'sent', providerId: data.id ?? null, sentAt: now() })
    return { sent: true, id: data.id }
  } catch (e) {
    await dbPatch(env, 'email_log', qeq('id', id), { status: 'failed', error: String(e.message).slice(0, 300) }).catch(() => {})
    return { sent: false, reason: e.message }
  }
}
