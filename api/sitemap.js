// GET /sitemap.xml — dynamic sitemap (static routes + available listings).
import { sitemapXml } from '../server/lib/sitemap.js'

export default async function handler(_req, res) {
  try {
    const xml = await sitemapXml(process.env)
    res.setHeader('Content-Type', 'application/xml; charset=utf-8')
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate')
    return res.status(200).send(xml)
  } catch {
    return res.status(500).send('Sitemap unavailable')
  }
}
