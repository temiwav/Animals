// Vercel serverless endpoint — POST /api/<operation>. Same-origin with the
// SPA; Supabase JWT in Authorization: Bearer. All privileged logic lives in
// api/lib handlers; Postgres access is service-role + SECURITY DEFINER RPCs.
import { dispatch } from '../server/dispatch.js'

// AI generation can run ~30s; default serverless timeout (10-15s) kills it.
export const config = { maxDuration: 60 }

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(204).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const env = process.env
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(503).json({ error: 'Backend is not configured.' })
  }
  const name = Array.isArray(req.query.name) ? req.query.name[0] : req.query.name
  const authHeader = req.headers.authorization ?? ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null
  try {
    const result = await dispatch(env, name, token, req.body ?? {})
    return res.status(200).json({ result })
  } catch (e) {
    return res.status(e?.status && e.status >= 400 && e.status < 600 ? e.status : 500)
      .json({ error: e?.message ?? 'Internal error' })
  }
}
