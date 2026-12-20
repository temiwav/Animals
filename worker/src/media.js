// Cloudinary SIGNED uploads + private medical document access (Postgres store).
// The API secret lives only in Worker secrets — the browser gets a short-lived
// signature, never the secret.
//
// Listing images:  folder pawmart/animals/<code>, public delivery.
// Medical docs:    type=authenticated → private; delivery only via signed URLs
//                  issued by generateMedicalDocumentAccess after role/ownership
//                  checks. Never a public URL.

import { ApiError } from './jwt.js'
import { dbGet, dbInsert, dbWhere, dbList, rid } from './db.js'
import { str } from './validate.js'
import { audit, requireRole } from './handlers.js'

const enc = new TextEncoder()
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

async function sha1Hex(msg) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', enc.encode(msg)))]
    .map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function cloudinarySignature(params, secret) {
  const s = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&') + secret
  return sha1Hex(s)
}

function cloudConfig(env) {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new ApiError(503, 'Image uploads are not configured — set Cloudinary secrets on the Worker.')
  }
  return { cloud: env.CLOUDINARY_CLOUD_NAME, key: env.CLOUDINARY_API_KEY, secret: env.CLOUDINARY_API_SECRET }
}

const isStaff = (auth) => ['superAdmin', 'storeManager', 'veterinarian'].some((r) => auth[r] === true)

async function purchasedAnimal(env, uid, animalId) {
  const orders = await dbWhere(env, 'orders', 'customerId', uid, 'select=id')
  if (!orders.length) return false
  const ids = orders.map((o) => `("${o.id}")`).join(',')
  const items = await dbList(env, 'order_items', `orderId=in.${ids}&animalId=eq.${animalId}&select=id&limit=1`)
  return items.length > 0
}

// ------------------------------------------- signed listing-image upload
export async function getImageUploadSignature(env, auth, body) {
  requireRole(auth, ['superAdmin', 'storeManager'])
  const { cloud, key, secret } = cloudConfig(env)
  const animalCode = str(body?.animalCode, 'animalCode', { required: false, max: 40 })
  const timestamp = Math.floor(Date.now() / 1000)
  const folder = body?.brand === true
    ? 'pawmart/brand'                                       // logo etc — superAdmin/storeManager only
    : `pawmart/animals/${animalCode ?? str(body?.animalCode, 'animalCode')}`
  const params = { timestamp, folder }
  return {
    cloudName: cloud, apiKey: key, timestamp, ...params,
    signature: await cloudinarySignature(params, secret),
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloud}/image/upload`,
  }
}

// ----------------------------------- signed PRIVATE medical-document upload
export async function getMedicalUploadSignature(env, auth, body) {
  requireRole(auth, ['superAdmin', 'storeManager', 'veterinarian'])
  const { cloud, key, secret } = cloudConfig(env)
  const animalId = str(body?.animalId, 'animalId', { max: 80 })
  const recordId = str(body?.recordId, 'recordId', { max: 80 })
  const timestamp = Math.floor(Date.now() / 1000)
  const params = { timestamp, type: 'authenticated', folder: `pawmart/medical/${animalId}/${recordId}` }
  return {
    cloudName: cloud, apiKey: key, timestamp, ...params,
    signature: await cloudinarySignature(params, secret),
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloud}/image/upload`,
  }
}

// --------------------------------------- generateMedicalDocumentAccess
export async function generateMedicalDocumentAccess(env, auth, body) {
  const { cloud, secret } = cloudConfig(env)
  const animalId = str(body?.animalId, 'animalId')
  const recordId = str(body?.recordId, 'recordId')
  const docId = str(body?.documentId, 'documentId')

  const d = await dbGet(env, 'medical_documents', docId)
  if (!d || d.recordId !== recordId || d.animalId !== animalId) {
    throw new ApiError(404, 'Document not found.')
  }
  if (!d.publicId || d.storage !== 'cloudinary_authenticated') {
    throw new ApiError(409, 'Document has no private object to serve.')
  }

  if (!isStaff(auth)) {
    if (d.status !== 'verified' || d.customerVisible !== true) {
      throw new ApiError(403, 'Not entitled to this document.')
    }
    if (!(await purchasedAnimal(env, auth.uid, animalId))) {
      throw new ApiError(403, 'Not entitled to this document.')
    }
  }

  const expires = Math.floor(Date.now() / 1000) + 600
  const toSign = `image/authenticated/${d.publicId}${expires}`
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = b64url(await crypto.subtle.sign('HMAC', key, enc.encode(toSign))).slice(0, 8)
  const url = `https://res.cloudinary.com/${cloud}/image/authenticated/s--${sig}--/v1/${d.publicId}?_a=${expires}`
  await audit(env, auth.uid, 'medical_doc_access', 'medicalRecords', recordId, { animalId, docId })
  return { url, expiresAt: new Date(expires * 1000).toISOString() }
}

// Purchaser-facing list of shareable docs — backend entitlement check.
export async function listSharedMedicalDocuments(env, auth, body) {
  const animalId = str(body?.animalId, 'animalId')
  const staff = isStaff(auth)
  if (!staff && !(await purchasedAnimal(env, auth.uid, animalId))) {
    throw new ApiError(403, 'Not entitled to documents for this animal.')
  }
  const docs = await dbWhere(env, 'medical_documents', 'animalId', animalId)
  return {
    documents: docs
      .filter((d) => staff || (d.status === 'verified' && d.customerVisible === true))
      .map((d) => ({
        recordId: d.recordId, documentId: d.id,
        filename: d.filename ?? null, format: d.format ?? null,
        status: d.status ?? null, customerVisible: d.customerVisible === true,
      })),
  }
}

// Register the uploaded document on the medical record (vet/admin only).
export async function registerMedicalDocument(env, auth, body) {
  requireRole(auth, ['superAdmin', 'storeManager', 'veterinarian'])
  const animalId = str(body?.animalId, 'animalId')
  const recordId = str(body?.recordId, 'recordId')
  const publicId = str(body?.publicId, 'publicId', { max: 200 })
  const docId = 'doc-' + rid()
  await dbInsert(env, 'medical_documents', {
    id: docId, recordId, animalId,
    storage: 'cloudinary_authenticated', publicId,
    filename: str(body?.filename, 'filename', { required: false, max: 200 }) ?? null,
    bytes: Number.isInteger(body?.bytes) ? body.bytes : null,
    format: str(body?.format, 'format', { required: false, max: 10 }) ?? null,
    status: 'pending_review', customerVisible: false, uploadedBy: auth.uid,
    uploadedAt: new Date().toISOString(),
  })
  await audit(env, auth.uid, 'medical_doc_register', 'medicalRecords', recordId, { animalId, docId })
  return { documentId: docId }
}
