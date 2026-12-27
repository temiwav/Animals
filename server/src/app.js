// Express application — thin adapter over the platform-independent dispatch()
// and server/lib handlers (same code the Vercel functions call).
import express from 'express'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import { dispatch } from '../dispatch.js'
import { bachsWebhook } from '../lib/payments.js'
import { withSecrets } from '../lib/secrets.js'
import { allowedOrigins } from './config.js'
import { startJobs } from './jobs/index.js'

export function createApp(env = process.env) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1) // Render/Vercel sit behind a proxy — needed for correct client IPs
  app.use(helmet())

  const origins = allowedOrigins(env)
  app.use((req, res, next) => {
    const origin = req.headers.origin
    if (origin && origins.has(origin)) {
      res.set('Access-Control-Allow-Origin', origin)
      res.set('Vary', 'Origin')
      res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type')
      res.set('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204)
    next()
  })

  // request log — one structured line per request
  app.use((req, res, next) => {
    const t = Date.now()
    res.on('finish', () => {
      console.log(JSON.stringify({ m: req.method, p: req.originalUrl, s: res.statusCode, ms: Date.now() - t }))
    })
    next()
  })

  const apiLimiter = rateLimit({
    windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false,
    message: { error: 'Too many requests.' },
  })
  const webhookLimiter = rateLimit({
    windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false,
    message: { error: 'Too many requests.' },
  })

  app.get('/health', (_req, res) => {
    res.json({ ok: true, uptime: Math.round(process.uptime()), ts: Date.now() })
  })

  app.get('/sitemap.xml', async (_req, res) => {
    try {
      const { sitemapXml } = await import('../lib/sitemap.js')
      res.type('application/xml').send(await sitemapXml(env))
    } catch {
      res.status(500).send('Sitemap unavailable')
    }
  })

  // --- Bachs webhook: raw body BEFORE any JSON parsing (HMAC over exact bytes)
  app.post('/webhooks/bachs', webhookLimiter, express.raw({ type: '*/*', limit: '256kb' }),
    async (req, res) => {
      try {
        const raw = req.body?.toString('utf8') ?? ''
        const fakeReq = {
          text: async () => raw,
          headers: { get: (k) => req.headers[k.toLowerCase()] ?? null },
        }
        const response = await bachsWebhook(fakeReq, await withSecrets(env))
        res.status(response.status).send(await response.text())
      } catch (e) {
        console.error('webhook error:', e?.message)
        res.status(500).send('Handler failed')
      }
    })

  // --- Main API: POST /api/:name → dispatch (auth inside, same as serverless)
  app.post('/api/:name', apiLimiter, express.json({ limit: '256kb' }), async (req, res) => {
    const authHeader = req.headers.authorization ?? ''
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null
    try {
      const result = await dispatch(env, req.params.name, token, req.body ?? {})
      res.json({ result })
    } catch (e) {
      const status = e?.status && e.status >= 400 && e.status < 600 ? e.status : 500
      if (status === 500) console.error(`dispatch ${req.params.name}:`, e)
      res.status(status).json({ error: e?.message ?? 'Internal error' })
    }
  })

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }))
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' })
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Payload too large' })
    console.error('unhandled:', err)
    res.status(500).json({ error: 'Internal error' })
  })

  return app
}

export { startJobs }
