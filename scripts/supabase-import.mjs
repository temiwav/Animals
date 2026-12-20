#!/usr/bin/env node
// Import firestore-export.json into Supabase Postgres (idempotent upserts).
// Usage:
//   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=... \
//   node scripts/supabase-import.mjs [firestore-export.json]
//
// IMPORTANT: profiles/auth users are NOT migrated — Supabase Auth ids differ
// from Firebase uids. Orders/transactions keep their original customerId and
// must be re-linked after users re-register (see docs/MIGRATION.md).

import { readFileSync } from 'node:fs'

const FILE = process.argv[2] ?? 'firestore-export.json'
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars.')
  process.exit(1)
}
const H = {
  apikey: SUPABASE_SERVICE_ROLE_KEY,
  Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
  'Content-Type': 'application/json',
  Prefer: 'resolution=merge-duplicates,return=minimal',
}
const upsert = async (table, rows) => {
  if (!rows?.length) return 0
  for (let i = 0; i < rows.length; i += 100) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: 'POST', headers: H, body: JSON.stringify(rows.slice(i, i + 100)),
    })
    if (!res.ok) { console.error(`${table}:`, await res.text()); process.exit(1) }
  }
  return rows.length
}
// Postgres jsonb wants plain values already; timestamps pass through as ISO.
const clean = (r) => Object.fromEntries(
  Object.entries(r).filter(([, v]) => v !== undefined))

const dump = JSON.parse(readFileSync(FILE, 'utf8'))
const C = dump.collections
let total = 0
const run = async (label, table, rows) => {
  const n = await upsert(table, (rows ?? []).map(clean))
  total += n
  console.log(`${label} → ${table}: ${n}`)
}

await run('categories', 'animalCategories', C.animalCategories)
await run('breeds', 'breeds', C.breeds)
await run('animals', 'animals', C.animals)
for (const [animalId, s] of Object.entries(dump.animals ?? {})) {
  await run(`images(${animalId})`, 'animal_images', s.images.map((i) => ({ ...i, animalId })))
  await run(`medical(${animalId})`, 'medical_records', s.records.map((r) => ({ ...r, animalId })))
  await run(`docs(${animalId})`, 'medical_documents', s.documents.map((d) => ({ ...d, animalId })))
}
await run('providers', 'veterinaryProviders', C.veterinaryProviders)
await run('orders', 'orders', C.orders)
for (const [orderId, s] of Object.entries(dump.orders ?? {})) {
  await run(`items(${orderId})`, 'order_items', s.items.map((i) => ({ ...i, orderId })))
  await run(`history(${orderId})`, 'order_status_history', s.statusHistory.map((h) => ({ ...h, orderId })))
}
await run('transactions', 'transactions', C.transactions)
await run('reservations', 'inventory_reservations', C.inventoryReservations)
await run('deliveries', 'deliveries', C.deliveries)
await run('coupons', 'coupons', C.coupons)
await run('discounts', 'discounts', C.discounts)
await run('reviews', 'reviews', C.reviews)
await run('settings', 'business_settings',
  (C.businessSettings ?? []).map((s) => {
    const { id, ...rest } = s
    return { id, data: rest, isPublic: true }
  }))
await run('audit', 'audit_logs', C.auditLogs)
await run('newsletter', 'newsletter_subscriptions', C.newsletterSubscriptions)
await run('webhooks', 'webhook_events', C.webhookEvents)

// user subcollections → addresses + user_lists (only where uid is a Supabase uuid)
for (const [uid, s] of Object.entries(dump.users ?? {})) {
  if (!/^[0-9a-f-]{36}$/i.test(uid)) continue // Firebase uid — needs re-linking
  await run(`addresses(${uid})`, 'addresses', s.addresses.map((a) => ({ ...a, userId: uid })))
  for (const kind of ['cart', 'wishlist', 'saved']) {
    await run(`${kind}(${uid})`, 'user_lists',
      s[kind].map((i) => ({ userId: uid, kind, animalId: i.animalId ?? i.id })))
  }
}

console.log(`\nDone. ${total} rows upserted.`)
