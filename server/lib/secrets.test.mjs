// withSecrets merge semantics — env vars always win over dashboard-saved
// secrets, and every DB-sourced name is annotated in __secretSources so the
// integrations status can report which credential is actually in use.
import { describe, it, expect, vi, beforeAll } from 'vitest'
import { withSecrets } from './secrets.js'
import { encryptSecret } from './crypto.js'

const base = {
  SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k',
  SECRETS_ENCRYPTION_KEY: 'test-master-key-at-least-32-characters!!',
}

beforeAll(() => {
  // One shared store: AI_API_KEY + AI_MODEL + AI_BASE_URL saved via dashboard.
  globalThis.fetch = vi.fn(async () => new Response(JSON.stringify([
    { name: 'AI_API_KEY', value: encryptSecret(base, 'AIza-dashboard-key') },
    { name: 'AI_MODEL', value: encryptSecret(base, 'gemini-2.0-flash') },
    { name: 'AI_BASE_URL', value: encryptSecret(base, 'https://db-base.example/v1') },
  ]), { status: 200 }))
})

describe('withSecrets — env-over-dashboard precedence + source annotation', () => {
  it('env AI_API_KEY wins over the dashboard Gemini key; not annotated as database', async () => {
    const merged = await withSecrets({ ...base, AI_API_KEY: 'sk-env-key' })
    expect(merged.AI_API_KEY).toBe('sk-env-key')           // env always wins
    expect(merged.__secretSources.AI_API_KEY).toBeUndefined() // → status reports "environment"
    expect(merged.__secretSources.AI_MODEL).toBe('database')
    expect(merged.AI_MODEL).toBe('gemini-2.0-flash')       // dashboard fallback filled
  })

  it('dashboard value resolves when no env var is set, annotated database', async () => {
    const merged = await withSecrets({ ...base })
    expect(merged.AI_API_KEY).toBe('AIza-dashboard-key')
    expect(merged.__secretSources.AI_API_KEY).toBe('database')
    expect(merged.__secretSources.AI_BASE_URL).toBe('database')
  })
})
