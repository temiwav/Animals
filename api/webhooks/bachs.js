// Bachs payment webhook — HMAC-authenticated, raw body, no session token.
import { bachsWebhook } from '../../server/lib/payments.js'
import { withSecrets } from '../../server/lib/secrets.js'

export const config = { api: { bodyParser: false } }

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const chunks = []
  for await (const c of req) chunks.push(c)
  const raw = Buffer.concat(chunks).toString('utf8')
  const fakeReq = {
    text: async () => raw,
    headers: { get: (k) => req.headers[k.toLowerCase()] ?? null },
  }
  const response = await bachsWebhook(fakeReq, await withSecrets(process.env))
  const text = await response.text()
  return res.status(response.status).send(text)
}
