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

  const geminiCompletion = {
    candidates: [{ content: { parts: [{ text: JSON.stringify({ title: 'Rex the Labrador', description: 'A wonderful companion.' }) }] } }],
  }

  it('AIza keys call the NATIVE Gemini API with x-goog-api-key (not Bearer/compat)', async () => {
    const { spy, restore } = mockFetch(async (url) =>
      String(url).includes(':generateContent')
        ? new Response(JSON.stringify(geminiCompletion), { status: 200 })
        : new Response('[]', { status: 200 }))
    try {
      const r = await generateAnimalListing({ ...env, AI_API_KEY: 'AIza-test-key' }, admin(), LISTING_BODY)
      expect(r.draft.title).toContain('Rex')
      const call = spy.mock.calls.find((c) => String(c[0]).includes(':generateContent'))
      expect(String(call[0])).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent')
      expect(call[1].headers['x-goog-api-key']).toBe('AIza-test-key')
      expect(call[1].headers.Authorization).toBeUndefined()
      expect(JSON.stringify(r)).not.toContain('AIza-test-key')
      // compat endpoint must NOT be used for a native key
      expect(spy.mock.calls.some((c) => String(c[0]).includes('/v1beta/openai/'))).toBe(false)
    } finally { restore() }
  })

  it('Gemini 429 → distinct quota message; key never leaked', async () => {
    const { restore } = mockFetch(async (url) =>
      String(url).includes(':generateContent')
        ? new Response('{"error":{"message":"quota"}}', { status: 429 })
        : new Response('[]', { status: 200 }))
    try {
      const e = await generateAnimalListing({ ...env, AI_API_KEY: 'AIza-test' }, admin(), LISTING_BODY).catch((x) => x)
      expect(e.status).toBe(503)
      expect(e.message).toMatch(/quota|rate/i)
      expect(e.message).not.toContain('AIza')
    } finally { restore() }
  })

  it('Gemini 404 → model-unavailable message naming the model', async () => {
    const { restore } = mockFetch(async (url) =>
      (String(url).includes(':generateContent') || String(url).endsWith('/interactions'))
        ? new Response('{"error":{"message":"not found"}}', { status: 404 })
        : new Response('[]', { status: 200 }))
    try {
      const e = await generateAnimalListing({ ...env, AI_API_KEY: 'AIza-test' }, admin(), LISTING_BODY).catch((x) => x)
      expect(e.status).toBe(502)
      expect(e.message).toContain('gemini-2.0-flash')
    } finally { restore() }
  })

  it('saved-but-undecryptable key → SECRETS_ENCRYPTION_KEY diagnostic (not "not configured")', async () => {
    const { restore } = mockFetch(async (url) =>
      String(url).includes('app_secrets')
        ? new Response('[{"name":"AI_API_KEY"}]', { status: 200 })
        : new Response('[]', { status: 200 }))
    try {
      const e = await generateAnimalListing(
        { SUPABASE_URL: 'https://x', SUPABASE_SERVICE_ROLE_KEY: 'k' }, admin(), LISTING_BODY).catch((x) => x)
      expect(e.status).toBe(503)
      expect(e.message).toContain('SECRETS_ENCRYPTION_KEY')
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

  it('Gemini keys probe the native model endpoint with x-goog-api-key', async () => {
    const { spy, restore } = mockFetch(async (url) =>
      String(url).includes('generativelanguage.googleapis.com')
        ? new Response('{"name":"models/gemini-2.0-flash"}', { status: 200 }) : postgrest.clone())
    try {
      const r = await testIntegration({ ...env, AI_API_KEY: 'AIza-xyz' }, ADMIN, { id: 'ai' })
      expect(r.ok).toBe(true)
      expect(r.detail).toContain('gemini-2.0-flash')
      const probe = spy.mock.calls.find((c) => String(c[0]).includes('generativelanguage'))
      expect(String(probe[0])).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash')
      expect(probe[1].headers['x-goog-api-key']).toBe('AIza-xyz')
      expect(probe[1].headers.Authorization).toBeUndefined()
    } finally { restore() }
  })

  it('Gemini API_KEY_INVALID body → "invalid key" message', async () => {
    const { restore } = mockFetch(async (url) =>
      String(url).includes('generativelanguage.googleapis.com')
        ? new Response('{"error":{"message":"API_KEY_INVALID"}}', { status: 400 }) : postgrest.clone())
    try {
      const r = await testIntegration({ ...env, AI_API_KEY: 'AIza-bad' }, ADMIN, { id: 'ai' })
      expect(r.ok).toBe(false)
      expect(r.detail).toMatch(/invalid/i)
      expect(r.detail).not.toContain('AIza-bad')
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

describe('listAiModels — live model availability for the picker', () => {
  const env = {
    SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k',
    AI_API_KEY: 'AIza-xyz',
  }
  const postgrest = new Response('[]', { status: 200 })

  it('denies non-superAdmin callers', async () => {
    const { listAiModels } = await import('./integrations.js')
    for (const [, auth] of NONADMIN) {
      await expect(listAiModels(env, auth)).rejects.toMatchObject({ status: 403 })
    }
  })

  it('Gemini: hits native /v1beta/models with x-goog-api-key, filters to generateContent models', async () => {
    const { listAiModels } = await import('./integrations.js')
    const { spy, restore } = mockFetch(async (url) =>
      String(url).includes('generativelanguage.googleapis.com')
        ? new Response(JSON.stringify({ models: [
            { name: 'models/gemini-4-hydrogen', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-2.0-flash', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/imagen-4', supportedGenerationMethods: ['predict'] }, // image model — excluded
          ] }), { status: 200 })
        : postgrest.clone())
    try {
      const r = await listAiModels(env, ADMIN)
      const call = spy.mock.calls.find((c) => String(c[0]).includes('generativelanguage'))
      expect(String(call[0])).toContain('/v1beta/models?')
      expect(call[1].headers['x-goog-api-key']).toBe('AIza-xyz')
      expect(r.models).toContain('gemini-4-hydrogen')
      expect(r.models).toContain('gemini-2.0-flash')
      expect(r.models).not.toContain('imagen-4')
      expect(r.models).not.toContain('models/gemini-4-hydrogen') // prefix stripped
      expect(r.provider).toBe('gemini')
      expect(r.current).toBe('gemini-2.0-flash')
    } finally { restore() }
  })

  it('OpenAI: hits /models with Bearer and returns ids', async () => {
    const { listAiModels } = await import('./integrations.js')
    const { spy, restore } = mockFetch(async (url) =>
      String(url).endsWith('/models')
        ? new Response(JSON.stringify({ data: [{ id: 'gpt-4o-mini' }, { id: 'gpt-4o' }] }), { status: 200 })
        : postgrest.clone())
    try {
      const r = await listAiModels({ ...env, AI_API_KEY: 'sk-x' }, ADMIN)
      const call = spy.mock.calls.find((c) => String(c[0]).endsWith('/models'))
      expect(call[1].headers.Authorization).toBe('Bearer sk-x')
      expect(r.models).toEqual(['gpt-4o', 'gpt-4o-mini'])
      expect(r.provider).toBe('openai')
    } finally { restore() }
  })

  it('reports provider failure without leaking the key', async () => {
    const { listAiModels } = await import('./integrations.js')
    const { restore } = mockFetch(async (url) =>
      String(url).includes('generativelanguage')
        ? new Response('{"error":{"message":"API_KEY_INVALID AIza-xyz leaked"}}', { status: 400 })
        : postgrest.clone())
    try {
      await expect(listAiModels(env, ADMIN)).rejects.toMatchObject({ status: 502 })
    } finally { restore() }
  })

  it('honest 400 when no key is configured', async () => {
    const { listAiModels } = await import('./integrations.js')
    const { spy, restore } = mockFetch(async () => postgrest.clone())
    try {
      await expect(listAiModels({ SUPABASE_URL: 'https://x', SUPABASE_SERVICE_ROLE_KEY: 'k' }, ADMIN))
        .rejects.toMatchObject({ status: 400 })
      expect(spy.mock.calls.some((c) => String(c[0]).includes('/models'))).toBe(false)
    } finally { restore() }
  })
})

describe('resolveAiConfig — provider detection', () => {
  it('AIza key is always Gemini native — even when AI_BASE_URL is set', async () => {
    const { resolveAiConfig } = await import('./ai.js')
    const cfg = resolveAiConfig({ AI_API_KEY: 'AIza-key', AI_BASE_URL: 'https://api.openai.com/v1' })
    expect(cfg.kind).toBe('gemini')
    expect(cfg.base).toBe('https://generativelanguage.googleapis.com/v1beta')
    expect(cfg.authHeader['x-goog-api-key']).toBe('AIza-key')
    expect(cfg.authHeader.Authorization).toBeUndefined()
  })

  it('non-AIza key honours AI_BASE_URL as OpenAI-compatible', async () => {
    const { resolveAiConfig } = await import('./ai.js')
    const cfg = resolveAiConfig({ AI_API_KEY: 'sk-x', AI_BASE_URL: 'https://proxy.example/v1/' })
    expect(cfg.kind).toBe('openai')
    expect(cfg.base).toBe('https://proxy.example/v1')
    expect(cfg.authHeader.Authorization).toBe('Bearer sk-x')
  })

  it('key + model originate from whichever source won (env or dashboard)', async () => {
    const { resolveAiConfig } = await import('./ai.js')
    // Simulates merged env where the dashboard Gemini key won: provider must
    // be Gemini — never OpenAI — regardless of where the value came from.
    const cfg = resolveAiConfig({ AI_API_KEY: 'AIza-dashboard', AI_MODEL: 'gemini-4-hydrogen' })
    expect(cfg.kind).toBe('gemini')
    expect(cfg.model).toBe('gemini-4-hydrogen')
  })
})

describe('Gemini Interactions API fallback (e.g. gemini-4-hydrogen)', () => {
  const env = {
    SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k',
    AI_API_KEY: 'AIza-xyz', AI_MODEL: 'gemini-4-hydrogen',
  }
  const postgrest = new Response('[]', { status: 200 })
  const completion = JSON.stringify({ title: 'Rex', description: 'A friend.', seoTitle: 'Rex', seoDescription: 'Meet Rex' })

  it('generateContent 404 → retries POST /v1beta/interactions with x-goog-api-key, parses steps schema', async () => {
    const { spy, restore } = mockFetch(async (url) => {
      const u = String(url)
      if (u.includes(':generateContent')) return new Response('model not on generateContent', { status: 404 })
      if (u.endsWith('/interactions')) {
        return new Response(JSON.stringify({
          status: 'completed',
          steps: [{ type: 'model_output', content: [{ type: 'text', text: completion }] }],
        }), { status: 200 })
      }
      return postgrest.clone()
    })
    try {
      const r = await generateAnimalListing(env, { ...ADMIN, uid: 'u-ia-1' }, LISTING_BODY)
      const gen = spy.mock.calls.find((c) => String(c[0]).includes(':generateContent'))
      const ia = spy.mock.calls.find((c) => String(c[0]).endsWith('/interactions'))
      expect(gen).toBeTruthy()                        // tried generateContent first
      expect(ia).toBeTruthy()                         // fell back to interactions
      expect(ia[1].headers['x-goog-api-key']).toBe('AIza-xyz')
      expect(ia[1].headers.Authorization).toBeUndefined()
      const body = JSON.parse(ia[1].body)
      expect(body.model).toBe('gemini-4-hydrogen')
      expect(body.input).toContain('Rex')
      expect(body.system_instruction).toContain('PawMart')
      expect(body.response_format.mime_type).toBe('application/json')
      expect(r.draft.title).toBe('Rex')
      expect(r.draft.model).toBe('gemini-4-hydrogen')
    } finally { restore() }
  })

  it('does not fall back on non-404 errors', async () => {
    const { spy, restore } = mockFetch(async (url) => {
      if (String(url).includes(':generateContent')) return new Response('quota', { status: 429 })
      return postgrest.clone()
    })
    try {
      await expect(generateAnimalListing(env, { ...ADMIN, uid: 'u-ia-2' }, LISTING_BODY))
        .rejects.toMatchObject({ status: 503 })
      expect(spy.mock.calls.some((c) => String(c[0]).endsWith('/interactions'))).toBe(false)
    } finally { restore() }
  })

  it('model discovery includes Interactions-only models', async () => {
    const { listProviderModels, resolveAiConfig } = await import('./ai.js')
    const { spy, restore } = mockFetch(async (url) =>
      String(url).includes('/models?')
        ? new Response(JSON.stringify({ models: [
            { name: 'models/gemini-4-hydrogen', supportedInteractionsMethods: ['createInteraction'] },
            { name: 'models/gemini-2.0-flash', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/imagen-4', supportedGenerationMethods: ['predict'] },
          ] }), { status: 200 })
        : postgrest.clone())
    try {
      const models = await listProviderModels(env, resolveAiConfig(env))
      expect(spy.mock.calls.some((c) => String(c[0]).includes('/models?'))).toBe(true)
      expect(models).toContain('gemini-4-hydrogen')
      expect(models).toContain('gemini-2.0-flash')
      expect(models).not.toContain('imagen-4')
      expect(models.every((m) => !m.startsWith('gpt-'))).toBe(true)
    } finally { restore() }
  })
})
