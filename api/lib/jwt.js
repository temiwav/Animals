// Supabase JWT verification for the serverless backend — WebCrypto only.
// Verifies access tokens against the project's JWKS endpoint, then loads
// staff roles from Postgres (service key) into a claims object the
// requireRole() checks consume — identical shape to the old custom-claims.

import { dbList } from './db.js'

const b64json = (s) => JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/')))
const sigBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

const ALGS = {
  RS256: { import: { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, verify: { name: 'RSASSA-PKCS1-v1_5' } },
  ES256: { import: { name: 'ECDSA', namedCurve: 'P-256' }, verify: { name: 'ECDSA', hash: 'SHA-256' } },
  EdDSA: { import: { name: 'Ed25519' }, verify: { name: 'Ed25519' } },
}

let cachedJwks = { keys: null, exp: 0, url: null }

async function jwks(env) {
  const url = `${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`
  if (cachedJwks.keys && cachedJwks.exp > Date.now() && cachedJwks.url === url) return cachedJwks.keys
  const res = await fetch(url)
  if (!res.ok) throw new ApiError(502, 'Could not reach the authentication provider.')
  const data = await res.json()
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 300)
  cachedJwks = { keys: data.keys, exp: Date.now() + maxAge * 1000, url }
  return data.keys
}

/** Verify a Supabase access token; returns {uid, email, claims…, <role>:true}. */
export async function verifyIdToken(token, env) {
  const [h, p, s] = token.split('.')
  if (!h || !p || !s) throw new ApiError(401, 'Malformed token.')
  const header = b64json(h)
  const payload = b64json(p)
  const now = Math.floor(Date.now() / 1000)
  if (payload.exp < now) throw new ApiError(401, 'Session expired — please sign in again.')
  const iss = `${env.SUPABASE_URL}/auth/v1`
  if (payload.iss !== iss || (payload.aud !== 'authenticated' && payload.aud !== env.SUPABASE_PROJECT_REF)) {
    throw new ApiError(401, 'Token issued for a different application.')
  }
  const alg = ALGS[header.alg]
  if (!alg) throw new ApiError(401, 'Unsupported token algorithm.')
  const keys = await jwks(env)
  const jwk = keys.find((k) => k.kid === header.kid)
  if (!jwk) throw new ApiError(401, 'Unknown signing key.')
  const key = await crypto.subtle.importKey('jwk', jwk, alg.import, false, ['verify'])
  const ok = await crypto.subtle.verify(alg.verify, key, sigBytes(s), new TextEncoder().encode(`${h}.${p}`))
  if (!ok) throw new ApiError(401, 'Invalid token signature.')

  // Staff roles → same claims shape requireRole() expects. A failed lookup
  // must not silently degrade to no-roles — log it (function logs) so a 403
  // here is distinguishable from a genuine non-admin user.
  let rolesErr = null
  const roles = await dbList(env, 'staff_roles', `user_id=eq.${payload.sub}&select=role`)
    .catch((e) => {
      rolesErr = `${e?.pgStatus ? `HTTP ${e.pgStatus} → ` : ''}${e?.message ?? String(e)}`
      console.error(`staff_roles lookup failed for uid ${payload.sub}:`, rolesErr)
      return []
    })
  const auth = { uid: payload.sub, email: payload.email ?? null }
  for (const r of roles) auth[r.role] = true
  if (rolesErr) auth._rolesError = rolesErr // surfaced via /whoami diagnostics
  return auth
}

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
