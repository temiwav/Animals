// XML sitemap — shared by the Vercel function (api/sitemap.js) and the Express
// adapter. Lists static routes + every publicly available animal listing.
import { dbList } from './db.js'

const STATIC = ['', '/shop', '/breeds', '/offers']

export async function sitemapXml(env) {
  const base = (env.APP_BASE_URL ?? 'https://www.pawmartpet.shop').replace(/\/$/, '')
  const animals = await dbList(env, 'animals',
    'status=eq.available&order=updatedAt.desc&limit=5000', 'id,"updatedAt"').catch(() => [])
  const urls = [
    ...STATIC.map((p) => `  <url><loc>${base}${p}</loc></url>`),
    ...animals.map((a) => `  <url><loc>${base}/animal/${a.id}</loc>${a.updatedAt ? `<lastmod>${String(a.updatedAt).slice(0, 10)}</lastmod>` : ''}</url>`),
  ]
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}
