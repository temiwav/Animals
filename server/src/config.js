// Environment validation + derived config for the persistent server.
// Load .env.server then .env.local for local development (Render injects real env).
try { process.loadEnvFile(new URL('../../.env.server', import.meta.url)) } catch {}
try { process.loadEnvFile(new URL('../../.env.local', import.meta.url)) } catch {}

const REQUIRED = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']

export function validateEnv(env = process.env) {
  const missing = REQUIRED.filter((k) => !env[k]?.trim())
  return { ok: missing.length === 0, missing }
}

// Origins allowed to call the API cross-origin. Same-origin requests (no
// Origin header) are always allowed. APP_BASE_URL/FRONTEND_ORIGIN cover the
// storefront; localhost is for local dev only.
export function allowedOrigins(env = process.env) {
  const origins = new Set()
  for (const raw of [env.APP_BASE_URL, env.FRONTEND_ORIGIN]) {
    if (!raw) continue
    try {
      const u = new URL(raw)
      origins.add(u.origin)
      // accept www / non-www twin of the storefront domain
      if (u.hostname.startsWith('www.')) origins.add(`${u.protocol}//${u.hostname.slice(4)}`)
      else origins.add(`${u.protocol}//www.${u.hostname}`)
    } catch {}
  }
  if (env.ENVIRONMENT !== 'production' && env.NODE_ENV !== 'production') {
    origins.add('http://localhost:5173')
    origins.add('http://localhost:4173')
  }
  return origins
}

export const PORT = Number(process.env.PORT || 3000)
