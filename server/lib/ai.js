// AI-assisted animal listing generation (admin only).
//   AI_API_KEY   — secret (required). Google AI Studio keys ("AIza…") use the
//                  NATIVE Gemini API (/v1beta/models/{m}:generateContent with
//                  x-goog-api-key) — the documented auth mechanism for AI Studio.
//                  Anything else is treated as an OpenAI-compatible
//                  chat-completions API with Bearer auth.
//   AI_BASE_URL  — var (optional). Custom OpenAI-compatible endpoint only;
//                  native Gemini keys ignore it.
//   AI_MODEL     — var (optional). Default gpt-4o-mini / gemini-2.0-flash.
// If unconfigured → honest 503, never a fake draft.

import { createHash } from 'node:crypto'
import { ApiError } from './jwt.js'
import { dbInsert, dbList, rid } from './db.js'
import { requireRole, audit } from './handlers.js'
import { str } from './validate.js'

const FIELDS = [
  'title', 'description', 'introduction', 'breedOverview', 'physicalCharacteristics',
  'temperament', 'careGuide', 'groomingGuide', 'feedingConsiderations',
  'exerciseRequirements', 'trainingRecommendations', 'healthConsiderations',
  'puppyKittenCare', 'faqs', 'seoTitle', 'seoDescription', 'imageAltText',
]

const SYS = `You write animal listings for PawMart, a responsible pet marketplace.
Rules — follow strictly:
- Return ONLY a JSON object with these keys: ${FIELDS.join(', ')}. "faqs" is an array of {question, answer}; all other values are strings (markdown allowed).
- Professional, warm, trustworthy tone. UK/US English.
- The breed supplied by the administrator is authoritative — never question or change it.
- NEVER invent facts about the individual animal: no age, birth date, weight, vaccination, vet exam, microchip, pedigree, deworming or health claims unless supplied below. Where an individual detail is unknown, write about breed tendencies instead and phrase it clearly (e.g. "Persians typically…").
- Health content: describe breed-associated risks honestly; never call the animal "healthy", "vet-checked" or "certified" unless supplied healthNotes say so.
- No price claims, no guarantees, no legal promises.`

const GEMINI_NATIVE = 'https://generativelanguage.googleapis.com/v1beta'
const COOLDOWN_MS = 10_000
const lastGen = new Map() // uid → ts (per-isolate rate limit)

/** Single source of truth for provider resolution — testIntegration and
 *  generateAnimalListing must never diverge on endpoint/auth/model.
 *  kind 'gemini'  → native Google API, x-goog-api-key header
 *  kind 'openai'  → OpenAI-compatible chat-completions, Bearer header */
export function resolveAiConfig(env) {
  // An "AIza…" key is always a Google AI Studio key → native Gemini API.
  // AI_BASE_URL is only meaningful for non-Google (OpenAI-compatible) keys —
  // sending a Gemini key as Bearer to a custom endpoint can never work.
  const isGemini = String(env.AI_API_KEY ?? '').startsWith('AIza')
  return {
    kind: isGemini ? 'gemini' : 'openai',
    isGemini,
    key: env.AI_API_KEY ?? null,
    base: isGemini
      ? GEMINI_NATIVE
      : (env.AI_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/$/, ''),
    model: env.AI_MODEL ?? (isGemini ? 'gemini-2.0-flash' : 'gpt-4o-mini'),
    authHeader: isGemini
      ? { 'x-goog-api-key': env.AI_API_KEY }
      : { Authorization: `Bearer ${env.AI_API_KEY}` },
  }
}

// Scrub anything that looks like a credential out of provider error payloads
// before they touch logs or error messages.
const scrub = (s) => String(s ?? '').replace(/AIza[\w-]{10,}/g, 'AIza…')
  .replace(/sk-[\w-]{10,}/g, 'sk-…').replace(/Bearer\s+\S+/gi, 'Bearer …').slice(0, 300)

/** Map a provider HTTP failure to a precise, credential-free error. */
export async function providerError(res, model, cfg) {
  const body = await res.text().catch(() => '')
  let hint = ''
  try { hint = JSON.parse(body)?.error?.message ?? JSON.parse(body)?.error?.status ?? '' } catch {}
  console.error(`AI provider ${res.status} (${cfg.kind} ${cfg.model}):`, scrub(hint || body))
  const s = res.status
  if (s === 400 && /API_KEY_INVALID|api key not valid/i.test(hint + body)) {
    return new ApiError(502, 'The AI API key is invalid — paste a fresh key in Admin → Integrations → AI Assistant.')
  }
  if (s === 400) return new ApiError(502, 'The AI provider rejected the request format — report this to the developer.')
  if (s === 401) return new ApiError(502, `Invalid ${cfg.isGemini ? 'Gemini' : 'AI'} credentials — re-save the API key in Integrations.`)
  if (s === 403) return new ApiError(502, 'AI provider denied access — enable the Generative Language API for this key and check key restrictions in Google AI Studio.')
  if (s === 404) return new ApiError(502, `AI model "${model}" is not available to this key — use "Load available models" in Integrations → AI Assistant to pick a supported one.`)
  if (s === 429) return new ApiError(503, 'AI quota/rate limit reached — wait a minute or check the provider plan. The form works fine without AI.')
  if (s >= 500) return new ApiError(502, 'AI provider is temporarily unavailable — try again shortly.')
  return new ApiError(502, `AI provider error ${s}.`)
}

/** Call the configured provider; returns the generated text. Throws ApiError. */
export async function callAi(env, cfg, { system, user, signal }) {
  if (cfg.kind === 'gemini') {
    let res = await fetch(`${cfg.base}/models/${encodeURIComponent(cfg.model)}:generateContent`, {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json', ...cfg.authHeader },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: `${system}\n\n${user}` }] }],
        generationConfig: { temperature: 0.7, responseMimeType: 'application/json' },
      }),
    })
    if (res.status === 404) {
      // Some models (e.g. gemini-4-hydrogen during staged rollout) are exposed
      // via the Interactions API before the model lands on the generateContent
      // surface for a given key — retry there before declaring it unavailable.
      res = await fetch(`${cfg.base}/interactions`, {
        method: 'POST', signal,
        headers: { 'Content-Type': 'application/json', ...cfg.authHeader },
        body: JSON.stringify({
          model: cfg.model,
          system_instruction: system,
          input: user,
          response_format: { type: 'text', mime_type: 'application/json' },
        }),
      })
      if (res.ok) {
        const data = await res.json()
        const text = interactionText(data)
        if (text) return text
      }
    }
    if (!res.ok) throw await providerError(res, cfg.model, cfg)
    const data = await res.json()
    return (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('')
  }
  const post = (withFormat) => fetch(`${cfg.base}/chat/completions`, {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', ...cfg.authHeader },
    body: JSON.stringify({
      model: cfg.model, temperature: 0.7,
      ...(withFormat ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  })
  let res = await post(true)
  if (res.status === 400) res = await post(false) // provider without response_format
  if (!res.ok) throw await providerError(res, cfg.model, cfg)
  const data = await res.json()
  return data.choices?.[0]?.message?.content ?? ''
}

/** Extract generated text from an Interactions API response (steps schema). */
function interactionText(data) {
  for (const step of [...(data.steps ?? [])].reverse()) {
    if (step?.type !== 'model_output') continue
    const parts = (step.content ?? []).map((c) => c?.text ?? '').filter(Boolean)
    if (parts.length) return parts.join('')
  }
  return ''
}

/** List content-generation models actually available to the configured key.
 *  Gemini → GET /v1beta/models (native, same x-goog-api-key auth), filtered to
 *  generateContent OR Interactions-capable models;
 *  OpenAI-compatible → GET /models. Returns plain model ids. */
export async function listProviderModels(env, cfg) {
  const res = await fetch(
    cfg.kind === 'gemini' ? `${cfg.base}/models?pageSize=1000` : `${cfg.base}/models`,
    { headers: { Accept: 'application/json', ...cfg.authHeader } })
  if (!res.ok) throw await providerError(res, cfg.model, cfg)
  const data = await res.json()
  if (cfg.kind === 'gemini') {
    return (data.models ?? [])
      .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent')
        || (m.supportedInteractionsMethods ?? []).length > 0)
      .map((m) => String(m.name ?? '').replace(/^models\//, ''))
      .filter(Boolean).sort()
  }
  return (data.data ?? []).map((m) => m.id).filter(Boolean).sort()
}

export async function generateAnimalListing(env, auth, body) {
  requireRole(auth, ['superAdmin'])
  const cfg = resolveAiConfig(env)
  const { model } = cfg

  const input = {
    species: str(body?.species, 'species'),
    breedName: str(body?.breedName, 'breedName'),
    name: str(body?.name, 'name'),
    gender: body?.gender ? String(body.gender) : 'not specified',
    ageOrDob: body?.ageOrDob ? String(body.ageOrDob) : 'not specified',
    colour: body?.colour ? String(body.colour) : 'not specified',
    weightKg: body?.weightKg ? String(body.weightKg) : 'not specified',
    healthNotes: body?.healthNotes ? String(body.healthNotes) : 'none supplied',
    extraNotes: body?.extraNotes ? String(body.extraNotes) : 'none',
  }

  // Reuse: an identical request served a draft before → return it instead of
  // burning tokens again — works even when the provider is unconfigured, and
  // never counts against the generation cooldown. force=true regenerates.
  const inputHash = createHash('sha256').update(JSON.stringify(input)).digest('hex')
  if (body?.force !== true) {
    const [hit] = await dbList(env, 'ai_generations',
      `kind=eq.animal_listing&"inputHash"=eq.${inputHash}&order="createdAt".desc&limit=1`, 'draft')
      .catch(() => [])
    if (hit?.draft?.title) return { draft: hit.draft, cached: true, configured: true }
  }

  if (!env.AI_API_KEY) {
    // Distinguish "nothing saved" from "saved but undecryptable" — the latter
    // almost always means SECRETS_ENCRYPTION_KEY is missing in Vercel env.
    const [row] = await dbList(env, 'app_secrets', 'name=eq.AI_API_KEY&limit=1', 'name').catch(() => [])
    if (row) {
      throw new ApiError(503, 'An AI key is saved but could not be decrypted — set SECRETS_ENCRYPTION_KEY in the Vercel environment (same value as SECRETS_ENCRYPTION_KEY docs) and redeploy.')
    }
    throw new ApiError(503, 'AI provider not configured — save the API key in Admin → Integrations → AI Assistant (Google AI Studio "AIza…" keys auto-detect Gemini; optional AI_BASE_URL/AI_MODEL override).')
  }
  const last = lastGen.get(auth.uid) ?? 0
  if (Date.now() - last < COOLDOWN_MS) {
    throw new ApiError(429, `Please wait ${Math.ceil((COOLDOWN_MS - (Date.now() - last)) / 1000)}s before generating again.`)
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 45_000)
  let text = ''
  try {
    text = await callAi(env, cfg, {
      system: SYS,
      user: `Create a listing draft for this animal:\n${JSON.stringify(input, null, 2)}`,
      signal: controller.signal,
    })
  } catch (e) {
    if (e?.name === 'AbortError') throw new ApiError(504, 'AI generation timed out — try again.')
    throw e
  } finally { clearTimeout(timer) }
  lastGen.set(auth.uid, Date.now())

  let draft
  try { draft = JSON.parse(text) } catch {
    // tolerate ```json fences from providers that ignore response_format
    const m = text.match(/\{[\s\S]*\}/)
    try { draft = m && JSON.parse(m[0]) } catch { draft = null }
  }
  if (typeof draft !== 'object' || !draft?.title || !draft?.description) {
    throw new ApiError(502, 'AI provider returned an incomplete draft.')
  }
  draft.species = input.species
  draft.breedName = input.breedName
  draft.generatedAt = new Date().toISOString()
  draft.model = model

  await dbInsert(env, 'ai_generations', {
    id: rid(), uid: auth.uid, kind: 'animal_listing', input, inputHash, draft, model,
    status: 'generated', createdAt: new Date().toISOString(),
  }).catch(() => {})
  await audit(env, auth.uid, 'ai_generate_listing', 'ai_generations', input.name, { breed: input.breedName })
  return { draft, configured: true }
}
