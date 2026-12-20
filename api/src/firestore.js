// Firestore REST client for Cloudflare Workers — uses a service-account
// OAuth2 token; supports read/write transactions via beginTransaction/commit.

import { serviceAccountToken, ApiError } from './jwt.js'

const base = (env) =>
  `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`

// ---------- field (de)serialisation ----------
export const F = {
  s: (v) => ({ stringValue: v }),
  i: (v) => ({ integerValue: String(v) }),
  d: (v) => ({ doubleValue: v }),
  b: (v) => ({ booleanValue: v }),
  t: (d) => ({ timestampValue: (d instanceof Date ? d : new Date(d)).toISOString() }),
  n: () => ({ nullValue: null }),
  a: (arr) => ({ arrayValue: { values: arr.map(toField) } }),
  m: (obj) => ({ mapValue: { fields: toFields(obj) } }),
}

export function toField(v) {
  if (v === null || v === undefined) return F.n()
  if (typeof v === 'string') return F.s(v)
  if (typeof v === 'boolean') return F.b(v)
  if (typeof v === 'number') return Number.isInteger(v) ? F.i(v) : F.d(v)
  if (v instanceof Date) return F.t(v)
  if (Array.isArray(v)) return F.a(v)
  if (typeof v === 'object') {
    // Already a Firestore Field literal? pass through; otherwise map it.
    if ('stringValue' in v || 'integerValue' in v || 'doubleValue' in v || 'booleanValue' in v
        || 'timestampValue' in v || 'nullValue' in v || 'arrayValue' in v || 'mapValue' in v) return v
    return F.m(v)
  }
  return F.s(String(v))
}

export const toFields = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, toField(v)]))

export function fromField(v) {
  if ('stringValue' in v) return v.stringValue
  if ('integerValue' in v) return Number(v.integerValue)
  if ('doubleValue' in v) return v.doubleValue
  if ('booleanValue' in v) return v.booleanValue
  if ('timestampValue' in v) return v.timestampValue
  if ('nullValue' in v) return null
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(fromField)
  if ('mapValue' in v) return fromFields(v.mapValue.fields)
  return null
}

export const fromFields = (fields = {}) => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fromField(v)]))
export const docName = (env, path) => `projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents/${path}`

// ---------- raw calls ----------
async function api(env, path, init = {}, transaction) {
  const token = await serviceAccountToken(env)
  const url = `${base(env)}${path}`
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers },
  })
  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) {
    const msg = data?.error?.message ?? `Firestore error ${res.status}`
    throw new ApiError(res.status === 404 ? 404 : 502, msg)
  }
  return data
}

export async function getDoc(env, path, transaction) {
  try {
    const q = transaction ? `?transaction=${transaction}` : ''
    const d = await api(env, `/${path}${q}`)
    return { exists: true, id: path.split('/').pop(), name: d.name, data: fromFields(d.fields) }
  } catch (e) {
    if (e.status === 404) return { exists: false, id: path.split('/').pop(), data: null }
    throw e
  }
}

export async function queryDocs(env, structuredQuery, transaction) {
  const body = { structuredQuery }
  if (transaction) body.transaction = transaction
  const rows = await api(env, ':runQuery', { method: 'POST', body: JSON.stringify(body) })
  return (rows ?? [])
    .filter((r) => r.document)
    .map((r) => ({ id: r.document.name.split('/').pop(), name: r.document.name, data: fromFields(r.document.fields) }))
}

const eq = (fieldPath, value) => ({ fieldFilter: { field: { fieldPath }, op: 'EQUAL', value: toField(value) } })
export const where = { eq }
export const and = (...filters) => ({ compositeFilter: { op: 'AND', filters } })

/** List a collection (or subcollection path) directly. */
export async function listCollection(env, path, transaction) {
  const q = transaction ? `?transaction=${transaction}` : ''
  const d = await api(env, `/${path}${q}`)
  return (d?.documents ?? []).map((doc) => ({
    id: doc.name.split('/').pop(), name: doc.name, data: fromFields(doc.fields),
  }))
}

export async function listWhere(env, collectionId, filters, limit = 50, transaction) {
  return queryDocs(env, {
    from: [{ collectionId }],
    where: filters.length === 1 ? filters[0] : and(...filters),
    limit,
  }, transaction)
}

// ---------- transactions ----------
export async function runTransaction(env, fn, attempts = 3) {
  let lastErr
  for (let i = 0; i < attempts; i++) {
    const begin = await api(env, ':beginTransaction', {
      method: 'POST', body: JSON.stringify({ options: { readWrite: {} } }),
    })
    const transaction = begin.transaction
    try {
      const writes = []
      const tx = { transaction, writes, env }
      const result = await fn(tx)
      await api(env, ':commit', { method: 'POST', body: JSON.stringify({ transaction, writes }) })
      return result
    } catch (e) {
      lastErr = e
      if (e.status && e.status < 500 && e.status !== 409) throw e // client/precondition errors are not retried
    }
  }
  throw lastErr
}

export const w = {
  set: (env, path, fields) => ({
    update: { name: docName(env, path), fields: toFields(fields) },
  }),
  update: (env, path, fields) => ({
    update: { name: docName(env, path), fields: toFields(fields) },
    updateMask: { fieldPaths: Object.keys(fields) },
  }),
  create: (env, path, fields) => w.set(env, path, fields),
  delete: (env, path) => ({ delete: docName(env, path) }),
}
