// Integration management — superAdmin-only inspection, safe connection tests
// and the guarded Bachs sandbox→live switch. No secret value is ever returned.

import { ApiError } from './jwt.js'
import { dbGet, dbList, dbRpc, dbInsert, now } from './db.js'
import { audit, requireRole } from './handlers.js'
import { str } from './validate.js'
import { emailConfigured, senderHint, queueEmail } from './email.js'
import { resolveAiConfig, listProviderModels } from './ai.js'

const b = (v) => (v ? 'configured' : 'missing')

/** Resolve the effective Bachs credentials for a request. The admin-selected
 * environment lives in business_settings/bachsEnvironment; live mode uses the
 * separate BACHS_LIVE_* secrets so sandbox keys are never reused. */
export async function withBachsEnv(env) {
  const row = await dbGet(env, 'business_settings', 'bachsEnvironment', 'data').catch(() => null)
  const mode = row?.data?.value === 'live' ? 'live' : 'sandbox'
  if (mode === 'live' && env.BACHS_LIVE_API_KEY) {
    return {
      ...env,
      BACHS_RESOLVED: {
        apiKey: env.BACHS_LIVE_API_KEY,
        baseUrl: env.BACHS_LIVE_BASE_URL || 'https://api.bachs.io',
        webhookSecrets: [env.BACHS_LIVE_WEBHOOK_SECRET, env.BACHS_WEBHOOK_SECRET].filter(Boolean),
        environment: 'live',
      },
    }
  }
  return {
    ...env,
    BACHS_RESOLVED: {
      apiKey: env.BACHS_API_KEY,
      baseUrl: env.BACHS_BASE_URL || 'https://sandbox-api.bachs.io',
      webhookSecrets: [env.BACHS_WEBHOOK_SECRET].filter(Boolean),
      environment: 'sandbox',
    },
  }
}

const redactedBase = (u) => { try { return new URL(u).origin } catch { return null } }

// ------------------------------------------------------- status aggregation
export async function getIntegrationStatus(env, auth) {
  requireRole(auth, ['superAdmin'])
  const wenv = await withBachsEnv(env)
  const r = wenv.BACHS_RESOLVED
  const [lastWebhook, lastTx, checks] = await Promise.all([
    dbList(env, 'webhook_events', 'order=receivedAt.desc&limit=1').catch(() => []),
    dbList(env, 'transactions', 'status=eq.paid&order=updatedAt.desc&limit=1', 'reference,updatedAt,amountCents,currency').catch(() => []),
    dbGet(env, 'business_settings', 'integrationChecks', 'data').catch(() => null),
  ])
  const lastFailedTx = (await dbList(env, 'transactions', 'status=eq.failed&order=updatedAt.desc&limit=1', 'reference,updatedAt').catch(() => []))[0]
  const lw = lastWebhook[0]
  return {
    worker: { ok: true, environment: env.ENVIRONMENT ?? null, frontendOrigin: env.FRONTEND_ORIGIN ?? null },
    supabase: {
      url: env.SUPABASE_URL ?? null,
      anonKeyHint: 'set in frontend VITE_SUPABASE_ANON_KEY',
      serviceRoleKey: b(env.SUPABASE_SERVICE_ROLE_KEY),
    },
    bachs: {
      environment: r.environment,
      apiKey: r.apiKey ? 'configured' : 'missing',
      webhookSecret: r.webhookSecrets.length ? 'configured' : 'missing',
      baseUrl: redactedBase(r.baseUrl),
      liveCredentials: env.BACHS_LIVE_API_KEY ? 'configured' : 'missing',
      lastWebhook: lw ? { id: lw.id, type: lw.type, receivedAt: lw.receivedAt, status: lw.status } : null,
      lastPayment: lastTx[0] ?? null,
      lastFailedPayment: lastFailedTx ?? null,
    },
    cloudinary: {
      cloudName: env.CLOUDINARY_CLOUD_NAME ?? null,
      apiKey: b(env.CLOUDINARY_API_KEY),
      apiSecret: b(env.CLOUDINARY_API_SECRET),
    },
    email: {
      provider: 'resend',
      configured: emailConfigured(env),
      apiKey: env.RESEND_API_KEY ? 'configured' : 'missing',
      sender: senderHint(env),
      appBaseUrl: env.APP_BASE_URL ?? null,
      lastSent: (await dbList(env, 'email_log', "status=eq.sent&order=sentAt.desc&limit=1", 'kind,"sentAt"').catch(() => []))[0] ?? null,
      lastFailed: (await dbList(env, 'email_log', "status=eq.failed&order=createdAt.desc&limit=1", 'kind,error,"createdAt"').catch(() => []))[0] ?? null,
      note: 'Application emails (orders, payments, deliveries) send via Resend. Supabase Auth emails (confirm, reset) use Supabase’s own delivery unless SMTP is reconfigured.',
    },
    ai: await (async () => {
      const cfg = resolveAiConfig(env)
      // Which AI names are saved in app_secrets vs resolved from server env?
      // env vars always win — surfacing this prevents "saved a Gemini key but
      // the picker shows OpenAI models" mysteries caused by stale env vars.
      const stored = new Set(
        (await dbList(env, 'app_secrets', 'name=in.(AI_API_KEY,AI_BASE_URL,AI_MODEL)', 'name').catch(() => []))
          .map((r) => r.name))
      const fromDb = env.__secretSources ?? {}
      const envOverrides = [...stored].filter((n) => !fromDb[n] && env[n])
      return {
        apiKey: b(env.AI_API_KEY),
        apiKeySource: env.AI_API_KEY ? (fromDb.AI_API_KEY ? 'dashboard' : 'environment') : null,
        model: cfg.model,
        modelSource: env.AI_MODEL ? (fromDb.AI_MODEL ? 'dashboard' : 'environment') : 'default',
        provider: cfg.isGemini ? 'gemini' : 'openai-compatible',
        baseUrl: redactedBase(cfg.base),
        savedInDashboard: stored.size > 0,
        envOverrides,
      }
    })(),
    secrets: {
      // Whether AES-256-GCM credential storage is available (master key in Vercel env).
      encryption: env.SECRETS_ENCRYPTION_KEY ? 'configured' : 'missing',
    },
    lastChecks: checks?.data ?? {},
  }
}

// --------------------------------------------------------- connection tests
async function recordCheck(env, id, result) {
  const existing = await dbGet(env, 'business_settings', 'integrationChecks', 'data').catch(() => null)
  const data = { ...(existing?.data ?? {}), [id]: { ...result, at: now() } }
  await dbInsert(env, 'business_settings', [{ id: 'integrationChecks', data, isPublic: false }], { upsert: true })
}

export async function testIntegration(env, auth, body) {
  requireRole(auth, ['superAdmin'])
  let id = str(body?.id, 'id')
  let result
  try {
    if (id === 'supabase') {
      // Service-role round-trip proves URL + key; anon-context RLS must be
      // verified separately via dashboard/tests — reported honestly.
      await dbList(env, 'business_settings', 'limit=1', 'id')
      result = { ok: true, detail: 'Service-role query succeeded. RLS enforcement is policy-level (see migration 0002) — verify with an anon-key test.' }
    } else if (id === 'bachs') {
      const wenv = await withBachsEnv(env)
      const r = wenv.BACHS_RESOLVED
      if (!r.apiKey) throw new ApiError(400, `${r.environment} API key is not configured.`)
      // Non-transactional probe: fetching a non-existent session — 404 means
      // auth+base URL are good; 401/403 means bad credentials. Never charges.
      const res = await fetch(`${r.baseUrl}/v1/checkout-sessions/connection-test-nonexistent`, {
        headers: { Authorization: `Bearer ${r.apiKey}`, Accept: 'application/json' },
      })
      if (res.status === 401 || res.status === 403) throw new ApiError(502, `Authentication failed (${res.status}) — check the ${r.environment} API key.`)
      result = { ok: res.status === 404 || res.ok, detail: `Gateway responded ${res.status} on ${r.environment} (${redactedBase(r.baseUrl)}). No charge created.` }
    } else if (id === 'cloudinary') {
      if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
        throw new ApiError(400, 'Cloudinary credentials are not fully configured.')
      }
      const res = await fetch(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/usage`, {
        headers: { Authorization: `Basic ${btoa(`${env.CLOUDINARY_API_KEY}:${env.CLOUDINARY_API_SECRET}`)}` },
      })
      if (!res.ok) throw new ApiError(502, `Cloudinary responded ${res.status} — check credentials.`)
      result = { ok: true, detail: `Usage API reachable for cloud "${env.CLOUDINARY_CLOUD_NAME}".` }
    } else if (id === 'ai') {
      const cfg = resolveAiConfig(env)
      if (!cfg.key) {
        const [row] = await dbList(env, 'app_secrets', 'name=eq.AI_API_KEY&limit=1', 'name').catch(() => [])
        throw new ApiError(400, row
          ? 'An AI key is saved but could not be decrypted — SECRETS_ENCRYPTION_KEY is likely missing in Vercel env.'
          : 'AI_API_KEY is not configured — save the credential first.')
      }
      let res
      if (cfg.kind === 'gemini') {
        // Native probe: validates the credential AND the model in one free call —
        // same x-goog-api-key auth the generateContent call uses.
        res = await fetch(`${cfg.base}/models/${encodeURIComponent(cfg.model)}`, {
          headers: { ...cfg.authHeader, Accept: 'application/json' },
        })
      } else {
        // Probe the exact generation path: providers validate auth before the
        // body — 401/403 = bad key, anything else (typically 400) = authenticated.
        res = await fetch(`${cfg.base}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...cfg.authHeader },
          body: JSON.stringify({ model: cfg.model, messages: [] }),
        })
      }
      if (res.status === 400 && cfg.kind === 'gemini' && /API_KEY_INVALID/i.test(await res.text().catch(() => ''))) {
        throw new ApiError(502, 'Gemini reports the API key is invalid — re-save a correct AI Studio key.')
      }
      if (res.status === 401 || res.status === 403) {
        throw new ApiError(502, `Provider rejected the credential (${res.status}) — check the API key.`)
      }
      if (res.status === 404) {
        throw new ApiError(502, cfg.kind === 'gemini'
          ? `Model "${cfg.model}" not found — update AI_MODEL.`
          : `Endpoint not found (${redactedBase(cfg.base)}) — check AI_BASE_URL.`)
      }
      if (!res.ok && cfg.kind === 'gemini') throw new ApiError(502, `Gemini responded ${res.status}.`)
      result = { ok: true, detail: `Provider authenticated on ${redactedBase(cfg.base)} — same auth mechanism generation uses. Model: ${cfg.model}. No completion generated.` }
    } else if (id === 'email' || id === 'resend') {
      if (!env.RESEND_API_KEY) throw new ApiError(400, 'RESEND_API_KEY is not configured — set the Worker secret first.')
      if (!env.RESEND_FROM_EMAIL) throw new ApiError(400, 'RESEND_FROM_EMAIL is not configured.')
      const res = await fetch('https://api.resend.com/domains', {
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, Accept: 'application/json' },
      })
      if (res.status === 401 || res.status === 403) throw new ApiError(502, `Resend authentication failed (${res.status}) — check RESEND_API_KEY.`)
      result = { ok: res.ok, detail: res.ok ? 'Resend API reachable; credentials valid. No email sent.' : `Resend responded ${res.status}.` }
      id = 'resend'
    } else {
      throw new ApiError(400, 'Unknown integration.')
    }
  } catch (e) {
    result = { ok: false, detail: e.message }
  }
  await recordCheck(env, id, result)
  await audit(env, auth.uid, 'integration.test', 'business_settings', id, { ok: result.ok })
  return result
}

/** Models actually available to the configured AI key — drives the model
 *  picker so the admin can't save an unsupported identifier. */
export async function listAiModels(env, auth) {
  requireRole(auth, ['superAdmin'])
  const cfg = resolveAiConfig(env)
  if (!cfg.key) {
    const [row] = await dbList(env, 'app_secrets', 'name=eq.AI_API_KEY&limit=1', 'name').catch(() => [])
    throw new ApiError(400, row
      ? 'An AI key is saved but could not be decrypted — SECRETS_ENCRYPTION_KEY is likely missing in Vercel env.'
      : 'AI_API_KEY is not configured — save the credential first.')
  }
  const models = await listProviderModels(env, cfg)
  await audit(env, auth.uid, 'integration.list_models', 'business_settings', 'ai', { count: models.length })
  return { models, provider: cfg.kind, current: cfg.model }
}

// ------------------------------------------------------------- test email
export async function sendTestEmail(env, auth) {
  requireRole(auth, ['superAdmin'])
  if (!auth.email) throw new ApiError(400, 'Your account has no email address.')
  const r = await queueEmail(env, { kind: 'test', to: auth.email })
  await audit(env, auth.uid, 'email.test', 'email_log', null, { ok: r.sent })
  if (!r.sent) throw new ApiError(502, `Test email failed: ${r.reason}`)
  return { sent: true, to: auth.email }
}

// ------------------------------------------------- Bachs environment switch
export async function setBachsEnvironment(env, auth, body) {
  requireRole(auth, ['superAdmin'])
  const target = str(body?.environment, 'environment')
  if (target !== 'sandbox' && target !== 'live') throw new ApiError(400, 'environment must be sandbox or live.')
  if (body?.confirm !== `SWITCH_TO_${target.toUpperCase()}`) {
    throw new ApiError(400, `Confirmation required: send confirm = "SWITCH_TO_${target.toUpperCase()}".`)
  }
  if (target === 'live') {
    if (!env.BACHS_LIVE_API_KEY) throw new ApiError(400, 'BACHS_LIVE_API_KEY is not configured — set the live secret first.')
    // Prove live credentials before allowing the switch.
    const res = await fetch(`${(env.BACHS_LIVE_BASE_URL || 'https://api.bachs.io').replace(/\/$/, '')}/v1/checkout-sessions/connection-test-nonexistent`, {
      headers: { Authorization: `Bearer ${env.BACHS_LIVE_API_KEY}`, Accept: 'application/json' },
    })
    if (res.status === 401 || res.status === 403) throw new ApiError(502, 'Live credential test failed — check BACHS_LIVE_API_KEY.')
  }
  await dbInsert(env, 'business_settings', [{ id: 'bachsEnvironment', data: { value: target }, isPublic: true }], { upsert: true })
  await audit(env, auth.uid, 'bachs.environment', 'business_settings', 'bachsEnvironment', { environment: target })
  return { environment: target }
}
