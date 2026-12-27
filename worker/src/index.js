// PawMart trusted API — Cloudflare Worker (free tier).
// Verifies Supabase access tokens, enforces roles, and performs atomic
// Postgres operations via SECURITY DEFINER RPCs. Scheduled handler expires
// reservations.

import { verifyIdToken, ApiError } from './jwt.js'
import {
  reserveAnimal, releaseReservation, expireReservations, createOrder,
  cancelOrder, calculateDiscount, verifyMedicalRecord, assignStaffRole,
} from './handlers.js'
import { initializePayment, verifyPayment, getPaymentStatus, bachsWebhook, refundPayment } from './payments.js'
import { adminUpdateOrderStatus, adminSaveDelivery } from './admin.js'
import { getImageUploadSignature, getMedicalUploadSignature, generateMedicalDocumentAccess, registerMedicalDocument, listSharedMedicalDocuments } from './media.js'
import { getIntegrationStatus, testIntegration, setBachsEnvironment, sendTestEmail } from './integrations.js'
import { generateAnimalListing } from './ai.js'
import { setIntegrationSecret, withSecrets } from './secrets.js'

const ROUTES = {
  'POST /reserveAnimal': reserveAnimal,
  'POST /releaseReservation': releaseReservation,
  'POST /createOrder': createOrder,
  'POST /cancelOrder': cancelOrder,
  'POST /calculateDiscount': calculateDiscount,
  'POST /verifyMedicalRecord': verifyMedicalRecord,
  'POST /generateMedicalDocumentAccess': generateMedicalDocumentAccess,
  'POST /assignStaffRole': assignStaffRole,
  'POST /initializePayment': initializePayment,
  'POST /verifyPayment': verifyPayment,
  'POST /getPaymentStatus': getPaymentStatus,
  'POST /refundPayment': refundPayment,
  'POST /adminUpdateOrderStatus': adminUpdateOrderStatus,
  'POST /adminSaveDelivery': adminSaveDelivery,
  'POST /getImageUploadSignature': getImageUploadSignature,
  'POST /getMedicalUploadSignature': getMedicalUploadSignature,
  'POST /registerMedicalDocument': registerMedicalDocument,
  'POST /listSharedMedicalDocuments': listSharedMedicalDocuments,
  'POST /getIntegrationStatus': getIntegrationStatus,
  'POST /testIntegration': testIntegration,
  'POST /setBachsEnvironment': setBachsEnvironment,
  'POST /sendTestEmail': sendTestEmail,
  'POST /setIntegrationSecret': setIntegrationSecret,
  'POST /generateAnimalListing': generateAnimalListing,
  // Self-diagnostic — returns the caller's resolved roles (never secrets).
  'POST /whoami': (_env, auth) => ({
    uid: auth.uid, email: auth.email,
    roles: Object.keys(auth).filter((k) => auth[k] === true),
    rolesLookupError: auth._rolesError ?? null,
  }),
}

const ALLOWED_ORIGINS = (env) =>
  (env.FRONTEND_ORIGIN ?? 'http://localhost:5173,http://127.0.0.1:5173').split(',').map((s) => s.trim())

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') ?? ''
  const allowed = ALLOWED_ORIGINS(env)
  const ok = allowed.includes(origin)
  return {
    'Access-Control-Allow-Origin': ok ? origin : allowed[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  }
}

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })

    const url = new URL(request.url)
    const path = url.pathname.replace(/^\/?api/, '')

    // Liveness probe — proves deployment + config without exposing secrets.
    if (request.method === 'GET' && (path === '/health' || url.pathname === '/health')) {
      return json({
        ok: true, service: 'pawmart-api', env: env.ENVIRONMENT ?? 'unknown',
        configured: Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY),
        bachs: Boolean(env.BACHS_API_KEY), cloudinary: Boolean(env.CLOUDINARY_API_SECRET),
      }, 200, cors)
    }

    // Bachs webhook — HMAC-authenticated, no Firebase token. Reads raw body.
    if (request.method === 'POST' && (path === '/webhooks/bachs' || url.pathname === '/webhooks/bachs')) {
      return bachsWebhook(request, await withSecrets(env))
    }

    const handler = ROUTES[`${request.method} ${path}`] ?? ROUTES[`${request.method} ${url.pathname}`]
    if (!handler) return json({ error: 'Not found' }, 404, cors)
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      return json({ error: 'Backend is not configured.' }, 503, cors)
    }

    try {
      const authHeader = request.headers.get('Authorization') ?? ''
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null
      if (!token) throw new ApiError(401, 'Sign in required.')
      const auth = await verifyIdToken(token, env)
      const body = await request.json().catch(() => ({}))
      const result = await handler(await withSecrets(env), auth, body)
      return json({ result }, 200, cors)
    } catch (e) {
      const status = e.status ?? (e instanceof ApiError ? e.status : 500)
      return json({ error: e.message ?? 'Internal error' }, status, cors)
    }
  },

  // Cron Trigger — releases TTL-expired reservations (free tier).
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(
      expireReservations(env).then((r) => console.log(`expireReservations: released ${r.released}`))
        .catch((e) => console.error('expireReservations failed', e)),
    )
  },
}
