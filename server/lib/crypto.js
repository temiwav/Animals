// AES-256-GCM secret encryption for stored integration credentials.
// Master key: SECRETS_ENCRYPTION_KEY (Vercel env, never in the database).
// Stored format: v1.<iv_b64>.<tag_b64>.<ciphertext_b64> — unique IV per write.
// Plaintext legacy values (pre-encryption app_secrets rows) still resolve so
// existing credentials keep working; they re-encrypt on next save.

import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { ApiError } from './jwt.js'

const PREFIX = 'v1.'

function key(env) {
  if (!env.SECRETS_ENCRYPTION_KEY) {
    throw new ApiError(503, 'SECRETS_ENCRYPTION_KEY must be set as a Vercel environment variable before credentials can be stored (any random 32+ character string; keep it secret, never commit it).')
  }
  return createHash('sha256').update(String(env.SECRETS_ENCRYPTION_KEY)).digest()
}

export const encryptSecret = (env, plaintext) => {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(env), iv)
  const ct = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()])
  return `v1.${iv.toString('base64')}.${cipher.getAuthTag().toString('base64')}.${ct.toString('base64')}`
}

export const decryptSecret = (env, stored) => {
  if (!stored.startsWith(PREFIX)) return stored // legacy plaintext row
  const [, iv, tag, ct] = stored.split('.')
  const d = createDecipheriv('aes-256-gcm', key(env), Buffer.from(iv, 'base64'))
  d.setAuthTag(Buffer.from(tag, 'base64'))
  return Buffer.concat([d.update(Buffer.from(ct, 'base64')), d.final()]).toString('utf8')
}
