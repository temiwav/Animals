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

  it('reports ok when the provider accepts the key', async () => {
    const { spy, restore } = mockFetch(async (url) =>
      String(url).endsWith('/models') ? new Response('{}', { status: 200 }) : postgrest.clone())
    try {
      const r = await testIntegration(env, ADMIN, { id: 'ai' })
      expect(r.ok).toBe(true)
      expect(r.detail).toContain('gpt-4o-mini')
      const modelCall = spy.mock.calls.find((c) => String(c[0]).endsWith('/models'))
      expect(modelCall[1].headers.Authorization).toBe('Bearer sk-test-key')
    } finally { restore() }
  })

  it('reports failure without leaking the key on 401', async () => {
    const { restore } = mockFetch(async (url) =>
      String(url).endsWith('/models') ? new Response('bad key', { status: 401 }) : postgrest.clone())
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
      expect(spy.mock.calls.some((c) => String(c[0]).endsWith('/models'))).toBe(false)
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
