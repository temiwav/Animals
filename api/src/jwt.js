// Google service-account OAuth2 + Firebase ID-token verification for Workers.
// Uses WebCrypto only — no Node APIs, no firebase-admin.

const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const b64urlEncode = (obj) => btoa(unescape(encodeURIComponent(JSON.stringify(obj))))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

function pemToBuf(pem) {
  const b64 = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')
  const bin = atob(b64)
  const buf = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i)
  return buf.buffer
}

async function importPrivateKey(pem) {
  return crypto.subtle.importKey(
    'pkcs8', pemToBuf(pem),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false, ['sign'],
  )
}

// ---- service-account OAuth2 access token ----
let cachedToken = { token: null, exp: 0 }

export async function serviceAccountToken(env, scopes = 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit') {
  const now = Math.floor(Date.now() / 1000)
  if (cachedToken.token && cachedToken.exp > now + 60) return cachedToken.token
  if (!env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
    throw new ApiError(500, 'Backend is not configured (missing service-account credentials).')
  }
  const key = await importPrivateKey(env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'))
  const unsigned = `${b64urlEncode({ alg: 'RS256', typ: 'JWT' })}.${b64urlEncode({
    iss: env.FIREBASE_CLIENT_EMAIL,
    scope: scopes,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600,
  })}`
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned))
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${unsigned}.${b64url(sig)}`,
  })
  const data = await res.json()
  if (!data.access_token) throw new ApiError(502, 'Could not obtain Google access token.')
  cachedToken = { token: data.access_token, exp: now + (data.expires_in ?? 3500) }
  return data.access_token
}

// ---- Firebase ID-token verification ----
let cachedJwks = { keys: null, exp: 0 }

async function jwks() {
  if (cachedJwks.keys && cachedJwks.exp > Date.now()) return cachedJwks.keys
  const res = await fetch(JWKS_URL)
  const data = await res.json()
  const cc = res.headers.get('cache-control') ?? ''
  const maxAge = Number(/max-age=(\d+)/.exec(cc)?.[1] ?? 3600)
  cachedJwks = { keys: data.keys, exp: Date.now() + maxAge * 1000 }
  return data.keys
}

/** Verify a Firebase ID token; returns its claims or throws ApiError(401). */
export async function verifyIdToken(token, projectId) {
  const [h, p, s] = token.split('.')
  if (!h || !p || !s) throw new ApiError(401, 'Malformed token.')
  const header = JSON.parse(atob(h.replace(/-/g, '+').replace(/_/g, '/')))
  const payload = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/')))
  const now = Math.floor(Date.now() / 1000)
  if (payload.exp < now) throw new ApiError(401, 'Session expired — please sign in again.')
  if (payload.aud !== projectId || payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new ApiError(401, 'Token issued for a different application.')
  }
  const keys = await jwks()
  const jwk = keys.find((k) => k.kid === header.kid)
  if (!jwk) throw new ApiError(401, 'Unknown signing key.')
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
  const sigBytes = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sigBytes, new TextEncoder().encode(`${h}.${p}`))
  if (!ok) throw new ApiError(401, 'Invalid token signature.')
  return payload
}

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
