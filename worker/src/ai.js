// AI-assisted animal listing generation (admin only).
// Provider-agnostic: any OpenAI-compatible chat-completions API.
// Configure with secrets: AI_API_KEY; vars: AI_BASE_URL (default OpenAI),
// AI_MODEL (default gpt-4o-mini). If unconfigured → honest 503, never a fake draft.

import { ApiError } from './jwt.js'
import { dbInsert, rid } from './db.js'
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

export async function generateAnimalListing(env, auth, body) {
  requireRole(auth, ['superAdmin', 'storeManager'])
  if (!env.AI_API_KEY) throw new ApiError(503, 'AI provider not configured — set AI_API_KEY (and optionally AI_BASE_URL/AI_MODEL) as Worker secrets.')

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

  const base = (env.AI_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/$/, '')
  const model = env.AI_MODEL ?? 'gpt-4o-mini'
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 45_000)
  let text = ''
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.AI_API_KEY}` },
      body: JSON.stringify({
        model, temperature: 0.7, response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYS },
          { role: 'user', content: `Create a listing draft for this animal:\n${JSON.stringify(input, null, 2)}` },
        ],
      }),
    })
    if (!res.ok) throw new ApiError(502, `AI provider error ${res.status}`)
    const data = await res.json()
    text = data.choices?.[0]?.message?.content ?? ''
  } finally { clearTimeout(timer) }

  let draft
  try { draft = JSON.parse(text) } catch { throw new ApiError(502, 'AI provider returned invalid output.') }
  if (typeof draft !== 'object' || !draft?.title || !draft?.description) {
    throw new ApiError(502, 'AI provider returned an incomplete draft.')
  }
  draft.species = input.species
  draft.breedName = input.breedName
  draft.generatedAt = new Date().toISOString()
  draft.model = model

  await dbInsert(env, 'ai_generations', {
    id: rid(), uid: auth.uid, kind: 'animal_listing', input, model,
    status: 'generated', createdAt: new Date().toISOString(),
  }).catch(() => {})
  await audit(env, auth.uid, 'ai_generate_listing', 'ai_generations', input.name, { breed: input.breedName })
  return { draft, configured: true }
}
