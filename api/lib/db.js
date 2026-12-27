// Supabase PostgREST client for the serverless backend — service-role key only,
// never exposed to the browser. Atomic multi-write operations go through the
// SECURITY DEFINER RPCs in supabase/migrations/0003_functions.sql.

import { ApiError } from './jwt.js'

const base = (env) => `${env.SUPABASE_URL}/rest/v1`

async function pg(env, path, init = {}) {
  const res = await fetch(`${base(env)}${path}`, {
    ...init,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  })
  const raw = res.status === 204 ? null : await res.text().catch(() => null)
  let data = null
  try { data = raw && JSON.parse(raw) } catch { /* non-JSON error page */ }
  if (!res.ok) {
    // Surface the full PostgREST error — code/details/hint explain *why*
    // (bad column, bad filter, schema cache, auth failure) and contain no secrets.
    const parts = [data?.code, data?.message, data?.details ?? data?.detail, data?.hint]
      .filter(Boolean).join(' | ')
    const err = new ApiError(502, parts || `Postgres error ${res.status}: ${String(raw ?? '').slice(0, 200)}`)
    err.pgStatus = res.status
    throw err
  }
  return data
}

const eq = (k, v) => `${encodeURIComponent(k)}=eq.${encodeURIComponent(v)}`

/** Single row by primary key (or null). */
export async function dbGet(env, table, id, select = '*') {
  const rows = await pg(env, `/${encodeURIComponent(table)}?id=eq.${encodeURIComponent(id)}&select=${select}`)
  return rows?.[0] ?? null
}

export async function dbList(env, table, params = '', select = '*') {
  return (await pg(env, `/${encodeURIComponent(table)}?select=${select}${params ? '&' + params : ''}`)) ?? []
}

/** eq-filtered list. */
export const dbWhere = (env, table, field, value, extra = '', select = '*') =>
  dbList(env, table, `${eq(field, value)}${extra ? '&' + extra : ''}`, select)

export async function dbInsert(env, table, rows, { upsert = false, onConflict } = {}) {
  const qs = upsert ? `?on_conflict=${encodeURIComponent(onConflict ?? 'id')}` : ''
  await pg(env, `/${encodeURIComponent(table)}${qs}`, {
    method: 'POST',
    headers: { Prefer: upsert ? 'resolution=merge-duplicates,return=minimal' : 'return=minimal' },
    body: JSON.stringify(rows),
  })
}

export async function dbPatch(env, table, filter, fields) {
  await pg(env, `/${encodeURIComponent(table)}?${filter}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify(fields),
  })
}

export async function dbDelete(env, table, filter) {
  await pg(env, `/${encodeURIComponent(table)}?${filter}`, {
    method: 'DELETE', headers: { Prefer: 'return=minimal' },
  })
}

/** Call a Postgres function. Translates plpgsql errors (detail carries HTTP code). */
export async function dbRpc(env, fn, args = {}) {
  const res = await fetch(`${base(env)}/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  })
  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) {
    const status = Number(data?.details ?? data?.detail) || (res.status === 404 ? 404 : 500)
    throw new ApiError(status >= 400 && status < 600 ? status : 500, data?.message ?? `RPC ${fn} failed.`)
  }
  return data
}

export const now = () => new Date().toISOString()
export const rid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20)
export const qeq = eq
