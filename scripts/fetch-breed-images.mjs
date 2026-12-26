#!/usr/bin/env node
/**
 * Fetches 4 freely-licensed breed reference images per breed from Wikimedia Commons
 * into public/animals/{cats|dogs}/{slug}/ and writes docs/BREED_IMAGES_MANIFEST.json.
 *
 * Usage: node scripts/fetch-breed-images.mjs [--limit N] [--skip slug,slug]
 * Only licences permitting reuse are kept (CC-BY, CC-BY-SA, CC0, Public domain).
 */
import { mkdir, writeFile, access } from 'node:fs/promises'
import { join } from 'node:path'

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const OUT = join(ROOT, 'public', 'animals')
const MANIFEST = join(ROOT, 'docs', 'BREED_IMAGES_MANIFEST.json')
const UA = 'PawMart/1.0 (catalogue image fetch; contact: admin@pawmartpet.shop)'

const BREEDS = [
  ['cats', 'maine-coon', 'Maine Coon cat'],
  ['cats', 'scottish-fold', 'Scottish Fold cat'],
  ['cats', 'persian', 'Persian cat'],
  ['cats', 'british-shorthair', 'British Shorthair cat'],
  ['cats', 'ragdoll', 'Ragdoll cat'],
  ['dogs', 'rottweiler', 'Rottweiler dog'],
  ['dogs', 'boerboel', 'Boerboel dog'],
  ['dogs', 'toy-poodle', 'Toy Poodle dog'],
  ['dogs', 'miniature-poodle', 'Miniature Poodle dog'],
  ['dogs', 'cavapoo', 'Cavapoo dog'],
  ['dogs', 'goldendoodle', 'Goldendoodle dog'],
  ['dogs', 'german-shepherd', 'German Shepherd dog'],
  ['dogs', 'french-bulldog', 'French Bulldog'],
  ['dogs', 'golden-retriever', 'Golden Retriever dog'],
]

const OK_LICENCE = /cc0|cc by(-sa)? ?[1-4]|public domain|cc-by/i
const args = process.argv.slice(2)
const limit = args.includes('--limit') ? Number(args[args.indexOf('--limit') + 1]) : 4
const skip = (args.includes('--skip') ? args[args.indexOf('--skip') + 1] : '').split(',').filter(Boolean)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function api(params) {
  const url = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ format: 'json', ...params })
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } })
    if (res.ok) {
      const data = await res.json()
      if (data.query?.search || data.query?.pages) return data
    }
    await sleep(2000 * (attempt + 1))
  }
  throw new Error('Commons API failed after retries')
}

async function searchFiles(query, n) {
  const hits = await api({
    action: 'query', list: 'search', srsearch: query, srnamespace: '6', srlimit: String(n * 6),
  })
  const titles = (hits.query?.search ?? []).map((h) => h.title).filter((t) => /\.(jpe?g|png|webp)$/i.test(t))
  const out = []
  for (let i = 0; i < titles.length; i += 10) {
    const data = await api({
      action: 'query', titles: titles.slice(i, i + 10).join('|'), prop: 'imageinfo',
      iiprop: 'url|extmetadata|size|mime', iiurlwidth: '900',
    })
    out.push(...Object.values(data.query?.pages ?? {}))
    await sleep(600)
  }
  return out
}

const meta = (ii, k) => ii?.extmetadata?.[k]?.value?.replace(/<[^>]+>/g, '').trim() ?? ''

let manifest = { generated: new Date().toISOString(), source: 'Wikimedia Commons', breeds: {} }
try { manifest.breeds = JSON.parse(await (await import('node:fs/promises')).readFile(MANIFEST, 'utf8')).breeds ?? {} } catch {}

for (const [species, slug, query] of BREEDS) {
  if (skip.includes(slug)) continue
  const dir = join(OUT, species, slug)
  await mkdir(dir, { recursive: true })
  manifest.breeds[slug] = manifest.breeds[slug] ?? []
  try {
    let i = manifest.breeds[slug].length
    if (i >= limit) { console.log(`  ${slug}: manifest already has ${i} entries — skipping`); continue }
    const pages = await searchFiles(query, limit)
    const known = new Set(manifest.breeds[slug].map((e) => e.commonsTitle))
    for (const p of pages) {
      if (i >= limit) break
      const ii = p.imageinfo?.[0]
      if (!ii?.thumburl || (ii.width ?? 0) < 500) continue
      if (known.has(p.title)) continue
      const licence = meta(ii, 'LicenseShortName')
      if (!OK_LICENCE.test(licence)) continue
      const fname = `breed-ref-${String(i + 1).padStart(2, '0')}.jpg`
      const dest = join(dir, fname)
      const exists = await access(dest).then(() => true).catch(() => false)
      if (!exists) {
        const img = await fetch(ii.thumburl, { headers: { 'User-Agent': UA } })
        if (!img.ok) continue
        await writeFile(dest, Buffer.from(await img.arrayBuffer()))
      }
      manifest.breeds[slug].push({
        file: `public/animals/${species}/${slug}/${fname}`, species, breedSlug: slug,
        commonsTitle: p.title, source: ii.descriptionurl, author: meta(ii, 'Artist'),
        licence, attribution: meta(ii, 'AttributionRequired') === 'Yes' ? `${meta(ii, 'Artist')} / ${licence}` : '',
        fetchedAt: new Date().toISOString(), backfilled: exists || undefined,
      })
      i++
      process.stdout.write(`  ${slug}/${fname} [${licence}]${exists ? ' (manifest backfill)' : ''}\n`)
    }
    if (i < limit) console.log(`  ${slug}: only ${i}/${limit} usable images found`)
  } catch (e) {
    console.error(`  ${slug}: FAILED — ${e.message}`)
  }
}

await writeFile(MANIFEST, JSON.stringify(manifest, null, 2))
console.log(`\nManifest: ${MANIFEST}`)
