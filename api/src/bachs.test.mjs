import { describe, it, expect } from 'vitest'
import { centsToDecimal, decimalToCents, verifyWebhookSignature } from './bachs.js'

const enc = new TextEncoder()
async function sign(secret, t, body) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${body}`)))]
    .map((b) => b.toString(16).padStart(2, '0')).join('')
}

describe('money conversion', () => {
  it('cents → decimal string', () => {
    expect(centsToDecimal(2900)).toBe('29.00')
    expect(centsToDecimal(5)).toBe('0.05')
    expect(centsToDecimal(1250000)).toBe('12500.00')
  })
  it('decimal string → cents', () => {
    expect(decimalToCents('29.00')).toBe(2900)
    expect(decimalToCents('0.05')).toBe(5)
    expect(decimalToCents('75000.00')).toBe(7500000)
  })
  it('rejects malformed amounts', () => {
    expect(decimalToCents('abc')).toBeNull()
    expect(decimalToCents('1.999')).toBeNull()
    expect(decimalToCents('')).toBeNull()
  })
})

describe('verifyWebhookSignature', () => {
  const secret = 'whsec_test'
  const body = '{"id":"evt_1","type":"collection.succeeded"}'

  it('accepts a valid V2 signature', async () => {
    const t = Math.floor(Date.now() / 1000)
    const v2 = `t=${t},v1=${await sign(secret, t, body)}`
    expect(await verifyWebhookSignature(secret, body, { v2 })).toBe(true)
  })
  it('accepts if ANY v1 matches (rotation)', async () => {
    const t = Math.floor(Date.now() / 1000)
    const v2 = `t=${t},v1=${await sign('other-secret', t, body)},v1=${await sign(secret, t, body)}`
    expect(await verifyWebhookSignature(secret, body, { v2 })).toBe(true)
  })
  it('rejects wrong signature / wrong body / stale timestamp / missing secret', async () => {
    const t = Math.floor(Date.now() / 1000)
    expect(await verifyWebhookSignature(secret, body, { v2: `t=${t},v1=${'0'.repeat(64)}` })).toBe(false)
    const v2 = `t=${t},v1=${await sign(secret, t, body)}`
    expect(await verifyWebhookSignature(secret, body + ' ', { v2 })).toBe(false)
    const stale = `t=${t - 400},v1=${await sign(secret, t - 400, body)}`
    expect(await verifyWebhookSignature(secret, body, { v2: stale })).toBe(false)
    expect(await verifyWebhookSignature('', body, { v2 })).toBe(false)
    expect(await verifyWebhookSignature(secret, body, {})).toBe(false)
  })
  it('accepts legacy X-Bachs-Timestamp + X-Bachs-Signature', async () => {
    const t = Math.floor(Date.now() / 1000)
    expect(await verifyWebhookSignature(secret, body, { timestamp: String(t), signature: await sign(secret, t, body) })).toBe(true)
  })
})
