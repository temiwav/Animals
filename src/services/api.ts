import { supabase } from '@/lib/supabase'

// Trusted backend API — Vercel serverless functions. Endpoints verify the Supabase
// access token and run transactional logic via SECURITY DEFINER RPCs.

// Backend = same-origin Vercel serverless functions under /api.
// VITE_API_BASE_URL remains an optional override for development/proxies.
const BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api').replace(/\/$/, '')

export const isApiConfigured = Boolean(BASE)

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/** Call a protected API endpoint with the current Supabase access token. */
export async function callApi<Req = unknown, Res = unknown>(name: string, body: Req): Promise<Res> {
  if (!BASE) throw new ApiError('Backend API is not configured.', 503)
  if (!supabase) throw new ApiError('Supabase is not configured.', 503)
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new ApiError('Sign in required.', 401)
  const res = await fetch(`${BASE}/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status)
  return data.result as Res
}
