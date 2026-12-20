#!/usr/bin/env node
// Catalogue/image reconciliation report — no writes.
// Usage: node scripts/reconcile-demo.mjs

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const PROJECT = 'animal-global'
const t = JSON.parse(readFileSync(join(homedir(), '.config', 'configstore', 'firebase-tools.json'), 'utf8')).tokens
const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ client_id: t.client_id ?? '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com', client_secret: 'j9iVZfS8kkCEFUPaAeJV0sAi', refresh_token: t.refresh_token, grant_type: 'refresh_token' }),
})
const { access_token } = await tokenRes.json()

const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`
const res = await fetch(`${BASE}/animals?pageSize=300`, { headers: { Authorization: `Bearer ${access_token}` } })
const docs = (await res.json()).documents ?? []
const F = (d, k) => d.fields?.[k]?.stringValue ?? d.fields?.[k]?.integerValue ?? d.fields?.[k]?.booleanValue

const files = readdirSync('public/images').filter((f) => /\.(jpg|png|webp)$/.test(f))
const fileSet = new Set(files.map((f) => `/images/${f}`))
const animals = docs.map((d) => ({ id: d.name.split('/').pop(), code: F(d, 'animalCode'), type: F(d, 'animalType'), status: F(d, 'status'), img: F(d, 'primaryImage') ?? F(d, 'imageUrl'), demo: F(d, 'isDemo') }))

const used = new Set(animals.map((a) => a.img).filter(Boolean))
const codes = {}
animals.forEach((a) => { if (a.code) codes[a.code] = (codes[a.code] ?? 0) + 1 })

console.log('=== PawMart catalogue reconciliation ===')
console.log(`Firestore animals: ${animals.length} (${animals.filter((a) => a.type === 'dog').length} dogs, ${animals.filter((a) => a.type === 'cat').length} cats, ${animals.filter((a) => a.demo).length} demo)`)
console.log(`Local image files: ${files.length}`)
console.log(`Animals without image: ${animals.filter((a) => !a.img).map((a) => a.code ?? a.id).join(', ') || 'none'}`)
console.log(`Missing image files (referenced but absent): ${animals.filter((a) => a.img && a.img.startsWith('/images/') && !fileSet.has(a.img)).map((a) => a.img).join(', ') || 'none'}`)
console.log(`Unreferenced image files: ${files.filter((f) => !used.has(`/images/${f}`)).join(', ') || 'none'}`)
console.log(`Duplicate animal codes: ${Object.entries(codes).filter(([, n]) => n > 1).map(([c]) => c).join(', ') || 'none'}`)
