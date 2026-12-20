#!/usr/bin/env node
// Export all Firestore data to firestore-export.json for the Supabase import.
// Uses the firebase-tools OAuth token (firebase login) — read-only, no writes.
// Usage: node scripts/firestore-export.mjs [out.json]

import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const PROJECT = 'animal-global'
const OUT = process.argv[2] ?? 'firestore-export.json'

const tokensPath = join(homedir(), '.config', 'configstore', 'firebase-tools.json')
const cfg = JSON.parse(readFileSync(tokensPath, 'utf8')).tokens
const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    client_id: cfg.client_id ?? '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
    client_secret: 'j9iVZfS8kkCEFUPaAeJV0sAi',
    refresh_token: cfg.refresh_token, grant_type: 'refresh_token',
  }),
})
const { access_token } = await tokenRes.json()
if (!access_token) { console.error('OAuth failed — run `firebase login` first.'); process.exit(1) }

const base = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`

const fromField = (v) =>
  'stringValue' in v ? v.stringValue
  : 'integerValue' in v ? Number(v.integerValue)
  : 'doubleValue' in v ? v.doubleValue
  : 'booleanValue' in v ? v.booleanValue
  : 'timestampValue' in v ? v.timestampValue
  : 'nullValue' in v ? null
  : 'arrayValue' in v ? (v.arrayValue.values ?? []).map(fromField)
  : 'mapValue' in v ? fromFields(v.mapValue.fields)
  : 'referenceValue' in v ? v.referenceValue
  : null
const fromFields = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, fromField(v)]))

async function list(path) {
  const docs = []
  let pageToken = ''
  do {
    const res = await fetch(`${base}/${path}?pageSize=300${pageToken ? `&pageToken=${pageToken}` : ''}`,
      { headers: { Authorization: `Bearer ${access_token}` } })
    const d = await res.json()
    if (!res.ok) { console.error(`List failed for ${path}:`, d); process.exit(1) }
    for (const doc of d.documents ?? []) {
      docs.push({ id: doc.name.split('/').pop(), ...fromFields(doc.fields) })
    }
    pageToken = d.nextPageToken ?? ''
  } while (pageToken)
  return docs
}

const TOP = ['animals', 'breeds', 'animalCategories', 'users', 'orders', 'transactions',
  'inventoryReservations', 'deliveries', 'coupons', 'discounts', 'reviews',
  'businessSettings', 'auditLogs', 'veterinaryProviders', 'newsletterSubscriptions',
  'staff', 'roles', 'webhookEvents', 'couponRedemptions', 'notifications',
  'destinationCompliance', 'payments']

const out = { exportedAt: new Date().toISOString(), collections: {} }
for (const c of TOP) {
  out.collections[c] = await list(c)
  console.log(`${c}: ${out.collections[c].length}`)
}

// Subcollections per animal: images + medicalRecords(+documents)
out.animals = {}
for (const a of out.collections.animals ?? []) {
  const images = await list(`animals/${a.id}/images`)
  const records = await list(`animals/${a.id}/medicalRecords`)
  const documents = []
  for (const r of records) {
    const ds = await list(`animals/${a.id}/medicalRecords/${r.id}/documents`)
    for (const d of ds) documents.push({ recordId: r.id, ...d })
  }
  out.animals[a.id] = { images, records, documents }
}
// Per-order subcollections
out.orders = {}
for (const o of out.collections.orders ?? []) {
  out.orders[o.id] = {
    items: await list(`orders/${o.id}/items`),
    statusHistory: await list(`orders/${o.id}/statusHistory`),
  }
}
// Per-user subcollections
out.users = {}
for (const u of out.collections.users ?? []) {
  out.users[u.id] = {
    addresses: await list(`users/${u.id}/addresses`),
    cart: await list(`users/${u.id}/cart`),
    wishlist: await list(`users/${u.id}/wishlist`),
    saved: await list(`users/${u.id}/saved`),
  }
}

writeFileSync(OUT, JSON.stringify(out, null, 2))
console.log(`\nWrote ${OUT}`)
