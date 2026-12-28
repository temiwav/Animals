// Shared dispatch for Vercel serverless API — the former Cloudflare Worker
// route table. Handlers are platform-agnostic: (env, auth, body) → result.
import { verifyIdToken, ApiError } from './lib/jwt.js'
import {
  reserveAnimal, releaseReservation, expireReservations, createOrder,
  cancelOrder, calculateDiscount, verifyMedicalRecord, assignStaffRole,
} from './lib/handlers.js'
import { initializePayment, verifyPayment, getPaymentStatus, refundPayment } from './lib/payments.js'
import { adminUpdateOrderStatus, adminSaveDelivery } from './lib/admin.js'
import { getImageUploadSignature, getMedicalUploadSignature, generateMedicalDocumentAccess, registerMedicalDocument, listSharedMedicalDocuments } from './lib/media.js'
import { getIntegrationStatus, testIntegration, listAiModels, setBachsEnvironment, sendTestEmail } from './lib/integrations.js'
import { generateAnimalListing } from './lib/ai.js'
import { setIntegrationSecret, removeIntegrationSecret, withSecrets } from './lib/secrets.js'

const ROUTES = {
  reserveAnimal, releaseReservation, expireReservations, createOrder,
  cancelOrder, calculateDiscount, verifyMedicalRecord, assignStaffRole,
  initializePayment, verifyPayment, getPaymentStatus, refundPayment,
  adminUpdateOrderStatus, adminSaveDelivery,
  getImageUploadSignature, getMedicalUploadSignature, generateMedicalDocumentAccess,
  registerMedicalDocument, listSharedMedicalDocuments,
  getIntegrationStatus, testIntegration, listAiModels, setBachsEnvironment, sendTestEmail,
  setIntegrationSecret, removeIntegrationSecret, generateAnimalListing,
  whoami: (_env, auth) => ({
    uid: auth.uid, email: auth.email,
    roles: Object.keys(auth).filter((k) => auth[k] === true),
    rolesLookupError: auth._rolesError ?? null,
  }),
}

/** Verify the caller, resolve stored secrets, run the named handler. */
export async function dispatch(env, name, token, body) {
  const fn = ROUTES[name]
  if (!fn) throw new ApiError(404, 'Not found')
  if (!token) throw new ApiError(401, 'Sign in required.')
  const auth = await verifyIdToken(token, env)
  return fn(await withSecrets(env), auth, body)
}
