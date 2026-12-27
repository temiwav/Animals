// AI integration tests — all provider calls mocked; no real API charges.
import { describe, it, expect, vi, afterEach } from 'vitest'
import { generateAnimalListing } from './ai.js'
import { testIntegration } from './integrations.js'

const ADMIN = { uid: 'u1', email: 'a@b.c', superAdmin: true }
const NONADMIN = [
  ['customer', { uid: 'u2', customer: true }],
  ['admin', { uid: 'u3', admin: true }],
  ['anonymous', { uid: 'u4' }],
]

const LISTING_BODY = { species: 'dog', breedName: 'Labrador', name: 'Rex' }

function mockFetch(handler) {
  const spy = vi.fn(handler)
  const restore = globalThis.fetch
  globalThis.fetch = spy
  return { spy, restore: () => { globalThis.fetch = restore } }
}

afterEach(() => vi.unstubAllGlobals())

describe('generateAnimalListing — authorization', () => {
  it('denies non-superAdmin callers', async () => {
    for (const [, auth] of NONADMIN) {
      await expect(generateAnimalListing({}, auth, LISTING_BODY))
        .rejects.toMatchObject({ status: 403 })
    }
  })

  it('fails closed (503) when no AI key is configured — never fabricates', async () => {
    await expect(generateAnimalListing({}, ADMIN, LISTING_BODY))
      .rejects.toMatchObject({ status: 503 })
  })
})

describe('generateAnimalListing — provider call (mocked)', () => {
  const env = {
    SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k',
    AI_API_KEY: 'sk-test-key',
  }
  // fresh uid per test — the handler enforces a per-uid generation cooldown
  let seq = 0
  const admin = () => ({ ...ADMIN, uid: `u-gen-${++seq}` })
  const completion = {
    choices: [{ message: { content: JSON.stringify({
      title: 'Rex the Labrador', description: 'A wonderful companion.',
      seoTitle: 'Rex', seoDescription: 'Meet Rex',
    }) } }],
  }

  it('generates a draft via mocked OpenAI-compat endpoint', async () => {
    const { spy, restore } = mockFetch(async (url) => {
      if (String(url).includes('/chat/completions')) {
        return new Response(JSON.stringify(completion), { status: 200 })
      }
      return new Response('[]', { status: 200 }) // audit insert etc.
    })
    try {
      const r = await generateAnimalListing(env, admin(), LISTING_BODY)
      expect(r.draft.title).toContain('Rex')
      // hit the OpenAI default base with Bearer auth, not the key in the URL
      const call = spy.mock.calls.find((c) => String(c[0]).includes('/chat/completions'))
      expect(String(call[0])).toBe('https://api.openai.com/v1/chat/completions')
      expect(call[1].headers.Authorization).toBe('Bearer sk-test-key')
      expect(JSON.stringify(r)).not.toContain('sk-test-key')
    } finally { restore() }
  })

  it('AIza keys auto-route to the Gemini compat endpoint', async () => {
    const { spy, restore } = mockFetch(async (url) =>
      String(url).includes('/chat/completions')
        ? new Response(JSON.stringify(completion), { status: 200 })
        : new Response('[]', { status: 200 }))
    try {
      const r = await generateAnimalListing({ ...env, AI_API_KEY: 'AIza-test' }, admin(), LISTING_BODY)
      expect(r.draft).toBeTruthy()
      const call = spy.mock.calls.find((c) => String(c[0]).includes('/chat/completions'))
      expect(String(call[0])).toContain('generativelanguage.googleapis.com')
    } finally { restore() }
  })

  it('persists the draft + inputHash so it can be reused', async () => {
    const { spy, restore } = mockFetch(async (url) =>
      String(url).includes('/chat/completions')
        ? new Response(JSON.stringify(completion), { status: 200 })
        : new Response('[]', { status: 200 }))
    try {
      await generateAnimalListing(env, admin(), LISTING_BODY)
      const insert = spy.mock.calls.find((c) => String(c[0]).includes('ai_generations') && c[1]?.method === 'POST')
      const body = JSON.parse(insert?.[1]?.body ?? '{}')
      const row = Array.isArray(body) ? body[0] : body
      expect(row.draft?.title).toContain('Rex')
      expect(row.inputHash).toMatch(/^[a-f0-9]{64}$/)
    } finally { restore() }
  })

  it('cache hit: identical input returns the stored draft with zero provider calls', async () => {
    const stored = { draft: { title: 'Rex the Labrador', description: 'cached' } }
    const { spy, restore } = mockFetch(async (url) =>
      String(url).includes('ai_generations')
        ? new Response(JSON.stringify([stored]), { status: 200 })
        : new Response('[]', { status: 200 }))
    try {
      const r = await generateAnimalListing(env, admin(), LISTING_BODY)
      expect(r.cached).toBe(true)
      expect(r.draft.title).toBe('Rex the Labrador')
      expect(spy.mock.calls.some((c) => String(c[0]).includes('/chat/completions'))).toBe(false)
    } finally { restore() }
  })

  it('cache hit works even with no API key configured (free draft reuse)', async () => {
    const stored = { draft: { title: 'Rex', description: 'cached' } }
    const { restore } = mockFetch(async (url) =>
      String(url).includes('ai_generations')
        ? new Response(JSON.stringify([stored]), { status: 200 })
        : new Response('[]', { status: 200 }))
    try {
      const r = await generateAnimalListing(
        { SUPABASE_URL: 'https://x', SUPABASE_SERVICE_ROLE_KEY: 'k' }, admin(), LISTING_BODY)
      expect(r.cached).toBe(true)
    } finally { restore() }
  })

  it('force=true bypasses the cache and calls the provider', async () => {
    const stored = { draft: { title: 'Old', description: 'stale' } }
    const { spy, restore } = mockFetch(async (url) => {
      if (String(url).includes('/chat/completions')) {
        return new Response(JSON.stringify(completion), { status: 200 })
      }
      return String(url).includes('ai_generations')
        ? new Response(JSON.stringify([stored]), { status: 200 })
        : new Response('[]', { status: 200 })
    })
    try {
      const r = await generateAnimalListing(env, admin(), { ...LISTING_BODY, force: true })
      expect(r.cached).toBeUndefined()
      expect(r.draft.title).toContain('Rex')
      expect(spy.mock.calls.some((c) => String(c[0]).includes('/chat/completions'))).toBe(true)
    } finally { restore() }
  })

  it('propagates provider auth failure as 502, key never in message', async () => {
    const { restore } = mockFetch(async (url) =>
      String(url).includes('/chat/completions')
        ? new Response('unauthorized', { status: 401 })
        : new Response('[]', { status: 200 }))
    try {
      const e = await generateAnimalListing(env, admin(), LISTING_BODY).catch((x) => x)
      expect(e.status).toBe(502)
      expect(e.message).not.toContain('sk-test-key')
    } finally { restore() }
  })
})

describe('testIntegration — ai', () => {
  const env = {
    SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k',
    AI_API_KEY: 'sk-test-key',
  }
  // PostgREST calls (business_settings read + integrationChecks upsert + audit)
  // get benign empty responses; only /models matters.
  const postgrest = new Response('[]', { status: 200 })

  it('probes the exact generation path — same endpoint, Bearer header, model', async () => {
    const { spy, restore } = mockFetch(async (url) =>
      String(url).includes('/chat/completions')
        ? new Response('{"error":"messages required"}', { status: 400 }) : postgrest.clone())
    try {
      const r = await testIntegration(env, ADMIN, { id: 'ai' })
      expect(r.ok).toBe(true) // 400 = authenticated, body rejected — zero tokens
      expect(r.detail).toContain('gpt-4o-mini')
      const probe = spy.mock.calls.find((c) => String(c[0]).includes('/chat/completions'))
      expect(String(probe[0])).toBe('https://api.openai.com/v1/chat/completions')
      expect(probe[1].method).toBe('POST')
      expect(probe[1].headers.Authorization).toBe('Bearer sk-test-key')
      expect(JSON.parse(probe[1].body).model).toBe('gpt-4o-mini')
    } finally { restore() }
  })

  it('Gemini keys probe the same compat endpoint generation uses', async () => {
    const { spy, restore } = mockFetch(async (url) =>
      String(url).includes('generativelanguage.googleapis.com')
        ? new Response('{"error":"invalid"}', { status: 400 }) : postgrest.clone())
    try {
      const r = await testIntegration({ ...env, AI_API_KEY: 'AIza-xyz' }, ADMIN, { id: 'ai' })
      expect(r.ok).toBe(true)
      expect(r.detail).toContain('gemini-2.0-flash')
      const probe = spy.mock.calls.find((c) => String(c[0]).includes('generativelanguage'))
      expect(String(probe[0])).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions')
      expect(probe[1].headers.Authorization).toBe('Bearer AIza-xyz')
    } finally { restore() }
  })

  it('404 → wrong endpoint base URL, reported honestly', async () => {
    const { restore } = mockFetch(async (url) =>
      String(url).includes('/chat/completions')
        ? new Response('not found', { status: 404 }) : postgrest.clone())
    try {
      const r = await testIntegration(env, ADMIN, { id: 'ai' })
      expect(r.ok).toBe(false)
      expect(r.detail).toContain('AI_BASE_URL')
      expect(r.detail).not.toContain('sk-test-key')
    } finally { restore() }
  })

  it('reports failure without leaking the key on 401', async () => {
    const { restore } = mockFetch(async (url) =>
      String(url).includes('/chat/completions')
        ? new Response('bad key', { status: 401 }) : postgrest.clone())
    try {
      const r = await testIntegration(env, ADMIN, { id: 'ai' })
      expect(r.ok).toBe(false)
      expect(r.detail).not.toContain('sk-test-key')
    } finally { restore() }
  })

  it('fails honestly when no key is stored', async () => {
    const { spy, restore } = mockFetch(async () => postgrest.clone())
    try {
      const r = await testIntegration({ SUPABASE_URL: 'https://x', SUPABASE_SERVICE_ROLE_KEY: 'k' }, ADMIN, { id: 'ai' })
      expect(r.ok).toBe(false)
      expect(r.detail).toContain('not configured')
      expect(spy.mock.calls.some((c) => String(c[0]).includes('/chat/completions'))).toBe(false)
    } finally { restore() }
  })
})

describe('AI secrets whitelist', () => {
  it('AI_API_KEY/AI_BASE_URL/AI_MODEL are storable credentials', async () => {
    const { STORABLE_SECRETS } = await import('./secrets.js')
    for (const n of ['AI_API_KEY', 'AI_BASE_URL', 'AI_MODEL']) {
      expect(STORABLE_SECRETS).toContain(n)
    }
  })
})
