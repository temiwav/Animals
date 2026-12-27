// Scheduled jobs for the persistent server. Replaces api/cron/* (Vercel Cron).
// Each job is guarded by a Postgres advisory lock (migration 0014) so multiple
// instances can't double-run; rpc_expire_reservations is also idempotent by design.
import { dbRpc } from '../../lib/db.js'
import { expireReservations } from '../../lib/handlers.js'

const JOB_LOCK_KEY = 88123401 // arbitrary bigint identifying "scheduled jobs"
const INTERVAL_MS = 15 * 60_000 // every 15 min (serverless cron was daily)

let lockWarned = false

async function withJobLock(env, fn) {
  let acquired = false
  try {
    acquired = !!(await dbRpc(env, 'rpc_try_job_lock', { p_key: JOB_LOCK_KEY }))
  } catch {
    if (!lockWarned) {
      lockWarned = true
      console.warn('rpc_try_job_lock unavailable (migration 0014 not applied?) — running job without distributed lock')
    }
    acquired = true // single-instance fallback; the job itself is idempotent
  }
  if (!acquired) return { skipped: true }
  try {
    return await fn()
  } finally {
    await dbRpc(env, 'rpc_release_job_lock', { p_key: JOB_LOCK_KEY }).catch(() => {})
  }
}

async function tick(env) {
  try {
    const r = await withJobLock(env, () => expireReservations(env))
    if (r && !r.skipped && r.released) console.log(`expire-reservations: released ${r.released}`)
  } catch (e) {
    console.error('expire-reservations failed:', e?.message)
  }
}

export function startJobs(env = process.env) {
  const timer = setInterval(() => tick(env), INTERVAL_MS)
  timer.unref?.()
  setTimeout(() => tick(env), 10_000).unref?.() // first run shortly after boot
  return () => clearInterval(timer)
}
