#!/usr/bin/env node
// Grant staff custom claims to a Firebase user without deploying Functions.
// Usage: node scripts/grant-admin.mjs <email|uid> role1,role2
//   e.g. node scripts/grant-admin.mjs owner@example.com superAdmin,storeManager
// Auth: uses the firebase-cli OAuth token (same as seed-firestore-cli.mjs).

import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const PROJECT = 'animal-global'
const ROLES = new Set(['superAdmin', 'storeManager', 'veterinarian', 'orderManager', 'financeManager', 'deliveryManager', 'supportAgent'])

const [,, target, roleArg = 'superAdmin'] = process.argv
if (!target) { console.error('Usage: node scripts/grant-admin.mjs <email|uid> roles'); process.exit(1) }
const roles = roleArg.split(',').map((r) => r.trim()).filter(Boolean)
for (const r of roles) if (!ROLES.has(r)) { console.error(`Unknown role: ${r}`); process.exit(1) }

const tokensPath = join(homedir(), '.config', 'configstore', 'firebase-tools.json')
const refreshToken = JSON.parse(readFileSync(tokensPath, 'utf8')).tokens?.refresh_token
const clientId = JSON.parse(readFileSync(tokensPath, 'utf8')).tokens?.client_id ?? '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com'
const clientSecret = 'j9iVZfS8kkCEFUPaAeJV0sAi'

const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: 'refresh_token' }),
})
const { access_token: oauth } = await tokenRes.json()
if (!oauth) { console.error('OAuth failed — run `firebase login` first.'); process.exit(1) }
const H = { Authorization: `Bearer ${oauth}`, 'Content-Type': 'application/json' }

let uid = target
if (target.includes('@')) {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:lookup`, {
    method: 'POST', headers: H, body: JSON.stringify({ email: [target] }),
  })
  const d = await r.json()
  uid = d.users?.[0]?.localId
  if (!uid) { console.error(`No user found for ${target}`); process.exit(1) }
}

const claims = Object.fromEntries(roles.map((r) => [r, true]))
const res = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`, {
  method: 'POST', headers: H,
  body: JSON.stringify({ localId: uid, customAttributes: JSON.stringify(claims) }),
})
if (!res.ok) { console.error('Failed:', await res.text()); process.exit(1) }
console.log(`Granted [${roles.join(', ')}] to ${target} (${uid}). They must sign out/in to pick up claims.`)
