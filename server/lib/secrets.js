// Integration secrets — two-tier resolution for the serverless backend.
//   1. Server-side env var (Vercel) always wins.
//   2. Fallback: app_secrets Postgres row, AES-256-GCM-encrypted, written by
//      the superAdmin through setIntegrationSecret. service_role-only table;
//      values are write-only and never returned by any API response.
// Plaintext rows written before encryption was introduced still resolve;
// they are re-encrypted on the next save. If SECRETS_ENCRYPTION_KEY is not
// set, stored credentials are simply unavailable (fail closed, no fallback
// to plaintext writes).

import { ApiError } from './jwt.js'
import { dbList, dbInsert, dbDelete, now } from './db.js'
import { requireRole, audit } from './handlers.js'
import { str } from './validate.js'
import { encryptSecret, decryptSecret } from './crypto.js'

// Only these names may be stored via the dashboard. Anything else is rejected.
export const STORABLE_SECRETS = [
  'RESEND_API_KEY', 'RESEND_FROM_EMAIL', 'RESEND_FROM_NAME', 'SUPPORT_EMAIL',
  'BACHS_API_KEY', 'BACHS_WEBHOOK_SECRET',
  'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET',
  'AI_API_KEY', 'AI_BASE_URL', 'AI_MODEL',
]

const CACHE_MS = 30_000
let cached = { map: null, exp: 0 }

/** Merge stored secrets under env — env vars always win; stored rows are fallbacks. */
export async function withSecrets(env) {
  if (!cached.map || cached.exp < Date.now()) {
    const rows = await dbList(env, 'app_secrets', 'select=name,value').catch(() => [])
    const map = new Map()
    for (const r of rows) {
      try { map.set(r.name, decryptSecret(env, r.value)) } catch { /* undecryptable row — skip */ }
    }
    cached = { map, exp: Date.now() + CACHE_MS }
  }
  if (!cached.map.size) return env
  const merged = { ...env, __secretSources: {} }
  for (const [name, value] of cached.map) {
    if (!merged[name]) {
      merged[name] = value
      merged.__secretSources[name] = 'database'
    }
  }
  return merged
}

/** POST /setIntegrationSecret — superAdmin writes or replaces a credential.
 * Empty value is a no-op (preserves the existing secret). Value never echoed back. */
export async function setIntegrationSecret(env, auth, body) {
  requireRole(auth, ['superAdmin'])
  const name = str(body?.name, 'name', { max: 60 })
  if (!STORABLE_SECRETS.includes(name)) {
    throw new ApiError(400, `${name} is not a configurable integration credential.`)
  }
  const value = body?.value === undefined || body?.value === null ? '' : String(body.value).trim()
  if (!value) {
    return { saved: false, preserved: true }
  }
  if (value.length > 4000) throw new ApiError(400, 'Value is too long.')
  await dbInsert(env, 'app_secrets', [{
    name, value: encryptSecret(env, value), updatedAt: now(), updatedBy: auth.uid,
  }], { upsert: true, onConflict: 'name' })
  cached = { map: null, exp: 0 } // invalidate per-isolate cache
  await audit(env, auth.uid, 'set_integration_secret', 'app_secrets', name)
  return { saved: true }
}

/** POST /removeIntegrationSecret — superAdmin explicitly deletes a credential. */
export async function removeIntegrationSecret(env, auth, body) {
  requireRole(auth, ['superAdmin'])
  const name = str(body?.name, 'name', { max: 60 })
  if (!STORABLE_SECRETS.includes(name)) {
    throw new ApiError(400, `${name} is not a configurable integration credential.`)
  }
  await dbDelete(env, 'app_secrets', `name=eq.${encodeURIComponent(name)}`)
  cached = { map: null, exp: 0 }
  await audit(env, auth.uid, 'remove_integration_secret', 'app_secrets', name)
  return { removed: true }
}
