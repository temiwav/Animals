// Vercel Cron — releases TTL-expired animal reservations.
// vercel.json schedules this daily (Hobby limit); reserveAnimal also expires
// lazily so a stale hold never blocks a real purchase.
import { expireReservations } from '../../server/lib/handlers.js'

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET
  if (secret && req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(503).json({ error: 'Backend is not configured.' })
  }
  try {
    const released = await expireReservations(process.env)
    return res.status(200).json({ released })
  } catch (e) {
    return res.status(500).json({ error: e?.message ?? 'Internal error' })
  }
}
