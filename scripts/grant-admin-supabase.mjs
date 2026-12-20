#!/usr/bin/env node
// Grant staff roles to a Supabase user. Replaces the Firebase-claims version.
// Usage:
//   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=... \
//   node scripts/grant-admin-supabase.mjs <email|uuid> role1,role2
//
// Requires the service-role key in the ENVIRONMENT ONLY — never paste it into
// source or Git. Only run as the project owner (the key is the trust boundary).

const ROLES = new Set(['superAdmin', 'storeManager', 'veterinarian', 'orderManager', 'financeManager', 'deliveryManager', 'supportAgent'])

const [,, target, roleArg = 'superAdmin'] = process.argv
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
if (!target || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Usage: SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/grant-admin-supabase.mjs <email|uuid> roles')
  process.exit(1)
}
const roles = roleArg.split(',').map((r) => r.trim()).filter(Boolean)
for (const r of roles) if (!ROLES.has(r)) { console.error(`Unknown role: ${r}`); process.exit(1) }

const H = {
  apikey: SUPABASE_SERVICE_ROLE_KEY,
  Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
  'Content-Type': 'application/json',
  Prefer: 'return=minimal',
}
const rest = (p, init = {}) =>
  fetch(`${SUPABASE_URL}/rest/v1/${p}`, { ...init, headers: { ...H, ...init.headers } })

let uid = target
if (target.includes('@')) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?filter=${encodeURIComponent(target)}`, { headers: H })
  const d = await r.json()
  uid = d.users?.find((u) => u.email?.toLowerCase() === target.toLowerCase())?.id
  if (!uid) { console.error(`No user found for ${target}`); process.exit(1) }
}

// Replace the user's staff role set (idempotent).
await rest(`staff_roles?user_id=eq.${uid}`, { method: 'DELETE' })
for (const role of roles) {
  const res = await rest('staff_roles', {
    method: 'POST',
    body: JSON.stringify({ user_id: uid, role }),
  })
  if (!res.ok) { console.error('Failed:', await res.text()); process.exit(1) }
}
await rest('audit_logs', {
  method: 'POST',
  body: JSON.stringify({ id: crypto.randomUUID().replace(/-/g, '').slice(0, 20), uid, action: 'grant_staff_roles', collection: 'staff_roles', docId: uid, meta: { roles, via: 'grant-admin-supabase.mjs' }, at: new Date().toISOString() }),
}).catch(() => {})
console.log(`Granted [${roles.join(', ')}] to ${target} (${uid}). They must sign out/in or refresh the page to pick up roles.`)
