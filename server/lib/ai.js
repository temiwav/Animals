// AI-assisted animal listing generation (admin only).
// Provider-agnostic: any OpenAI-compatible chat-completions API.
//   AI_API_KEY   — secret (required). Google AI Studio keys ("AIza…") auto-route
//                  to the official Gemini OpenAI-compatible endpoint.
//   AI_BASE_URL  — var (optional). Defaults to OpenAI, or Gemini for AIza keys.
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

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/openai'
const COOLDOWN_MS = 10_000
const lastGen = new Map() // uid → ts (per-isolate rate limit)

/** Single source of truth for provider resolution — testIntegration and
 *  generateAnimalListing must never diverge on endpoint/auth/model. */
export function resolveAiConfig(env) {
  const isGemini = String(env.AI_API_KEY ?? '').startsWith('AIza')
  return {
    isGemini,
    key: env.AI_API_KEY ?? null,
    base: (env.AI_BASE_URL ?? (isGemini ? GEMINI_BASE : 'https://api.openai.com/v1')).replace(/\/$/, ''),
    model: env.AI_MODEL ?? (isGemini ? 'gemini-2.0-flash' : 'gpt-4o-mini'),
    authHeader: { Authorization: `Bearer ${env.AI_API_KEY}` },
  }
}

export async function generateAnimalListing(env, auth, body) {
  requireRole(auth, ['superAdmin'])
  const { base, model, authHeader } = resolveAiConfig(env)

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
    const post = (withFormat) => fetch(`${base}/chat/completions`, {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...authHeader },
      body: JSON.stringify({
        model, temperature: 0.7,
        ...(withFormat ? { response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: 'system', content: SYS },
          { role: 'user', content: `Create a listing draft for this animal:\n${JSON.stringify(input, null, 2)}` },
        ],
      }),
    })
    let res = await post(true)
    if (res.status === 400) res = await post(false) // provider without response_format
    if (res.status === 401) {
      throw new ApiError(502, 'AI API key was rejected — replace AI_API_KEY in Integrations.')
    }
    if (res.status === 403) {
      throw new ApiError(502, 'AI provider denied access — enable the Generative Language API for this key and check key restrictions/model access.')
    }
    if (res.status === 404) {
      throw new ApiError(502, `AI model "${model}" not found — set AI_MODEL to a supported model.`)
    }
    if (res.status === 429) {
      throw new ApiError(503, 'AI quota exhausted — create the listing manually or retry later. The form works fine without AI.')
    }
    if (!res.ok) throw new ApiError(502, `AI provider error ${res.status}`)
    const data = await res.json()
    text = data.choices?.[0]?.message?.content ?? ''
  } catch (e) {
    if (e?.name === 'AbortError') throw new ApiError(504, 'AI provider timed out — try again.')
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
