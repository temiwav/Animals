import { auth } from '@/lib/firebase/auth'

// Trusted backend API — Cloudflare Worker (replaces Firebase Cloud Functions,
// which require the paid Blaze plan). Endpoints verify the Firebase ID token
// and run the same transactional logic via the Firestore REST API.

const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '')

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

/** Call a protected API endpoint with the current Firebase ID token. */
export async function callApi<Req = unknown, Res = unknown>(name: string, body: Req): Promise<Res> {
  if (!BASE) throw new ApiError('Backend API is not configured.', 503)
  const user = auth?.currentUser
  if (!user) throw new ApiError('Sign in required.', 401)
  const token = await user.getIdToken()
  const res = await fetch(`${BASE}/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status)
  return data.result as Res
}
