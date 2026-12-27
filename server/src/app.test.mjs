// Express adapter tests — verify routing, auth pass-through, CORS, body limits.
// Handlers are tested in server/lib/*.test.mjs; here we test the HTTP shell.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'

const env = {
  ...process.env,
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'dummy',
  ENVIRONMENT: 'production',
  APP_BASE_URL: 'https://www.pawmartpet.shop',
}

let server, base
beforeAll(async () => {
  const { createApp } = await import('./app.js')
  await new Promise((resolve) => {
    server = createApp(env).listen(0, () => {
      base = `http://localhost:${server.address().port}`
      resolve()
    })
  })
})
afterAll(() => server?.close())

describe('persistent API adapter', () => {
  it('GET /health returns ok', async () => {
    const r = await fetch(`${base}/health`)
    expect(r.status).toBe(200)
    const body = await r.json()
    expect(body.ok).toBe(true)
  })

  it('unknown route → 404', async () => {
    const r = await fetch(`${base}/nope`)
    expect(r.status).toBe(404)
  })

  it('GET /api/<op> → 404 (POST only)', async () => {
    const r = await fetch(`${base}/api/whoami`)
    expect(r.status).toBe(404)
  })

  it('POST /api/whoami without token → 401 via dispatch', async () => {
    const r = await fetch(`${base}/api/whoami`, { method: 'POST', body: '{}' })
    expect(r.status).toBe(401)
    expect(await r.json()).toHaveProperty('error')
  })

  it('unknown op → 404', async () => {
    const r = await fetch(`${base}/api/notARealOp`, { method: 'POST', body: '{}' })
    expect(r.status).toBe(404)
  })

  it('malformed JSON → 400', async () => {
    const r = await fetch(`${base}/api/whoami`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{broken',
    })
    expect(r.status).toBe(400)
  })

  it('CORS allows configured storefront origin', async () => {
    const r = await fetch(`${base}/api/whoami`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://www.pawmartpet.shop' },
    })
    expect(r.status).toBe(204)
    expect(r.headers.get('access-control-allow-origin')).toBe('https://www.pawmartpet.shop')
  })

  it('CORS allows non-www twin', async () => {
    const r = await fetch(`${base}/api/whoami`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://pawmartpet.shop' },
    })
    expect(r.headers.get('access-control-allow-origin')).toBe('https://pawmartpet.shop')
  })

  it('CORS does not allow arbitrary origin', async () => {
    const r = await fetch(`${base}/api/whoami`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example.com' },
    })
    expect(r.headers.get('access-control-allow-origin')).toBeNull()
  })

  it('webhook without signature → not 404/405', async () => {
    const r = await fetch(`${base}/webhooks/bachs`, { method: 'POST', body: 'x' })
    // no webhook secret configured → 503; proves route is wired
    expect([400, 401, 503]).toContain(r.status)
  })

  it('security headers present (helmet)', async () => {
    const r = await fetch(`${base}/health`)
    expect(r.headers.get('x-content-type-options')).toBe('nosniff')
    expect(r.headers.get('x-powered-by')).toBeNull()
  })
})
