// Integration secrets — two-tier resolution for the Worker.
//   1. Cloudflare Worker secret/var (env.NAME) always wins — wrangler-managed.
//   2. Fallback: app_secrets Postgres row, written by the superAdmin through
//      setIntegrationSecret. service_role-only table; values are write-only
//      and never returned by any API response.

import { ApiError } from './jwt.js'
import { dbList, dbInsert, now } from './db.js'
import { requireRole, audit } from './handlers.js'
import { str } from './validate.js'

// Only these names may be stored via the dashboard. Anything else is rejected.
export const STORABLE_SECRETS = [
  'AI_API_KEY', 'AI_BASE_URL', 'AI_MODEL',
  'RESEND_API_KEY', 'RESEND_FROM_EMAIL', 'RESEND_FROM_NAME',
  'BACHS_API_KEY', 'BACHS_WEBHOOK_SECRET',
  'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET',
]

const CACHE_MS = 30_000
let cached = { map: null, exp: 0 }

/** Merge stored secrets under env — env vars always win; stored rows are fallbacks. */
export async function withSecrets(env) {
  if (!cached.map || cached.exp < Date.now()) {
    const rows = await dbList(env, 'app_secrets', 'select=name,value').catch(() => [])
    cached = { map: new Map(rows.map((r) => [r.name, r.value])), exp: Date.now() + CACHE_MS }
  }
  if (!cached.map.size) return env
  const merged = { ...env }
  for (const [name, value] of cached.map) {
    if (!merged[name]) merged[name] = value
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
    name, value, updatedAt: now(), updatedBy: auth.uid,
  }], { upsert: true, onConflict: 'name' })
  cached = { map: null, exp: 0 } // invalidate per-isolate cache
  await audit(env, auth.uid, 'set_integration_secret', 'app_secrets', name)
  return { saved: true }
}
