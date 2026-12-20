// Cloudinary SIGNED uploads + private medical document access.
// The API secret lives only in Worker secrets — the browser gets a short-lived
// signature, never the secret. Unsigned public presets are NOT used: anyone
// could otherwise upload arbitrary content to the owner's cloud.
//
// Listing images:  folder pawmart/animals/<code>, public delivery.
// Medical docs:    type=authenticated → private; delivery only via signed URLs
//                  issued by generateMedicalDocumentAccess after role/ownership
//                  checks. Never a public URL.

import { ApiError } from './jwt.js'
import { getDoc, listWhere, listCollection, where } from './firestore.js'
import { str } from './validate.js'
import { audit, requireRole } from './handlers.js'

const enc = new TextEncoder()

async function sha1Hex(msg) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', enc.encode(msg)))]
    .map((b) => b.toString(16).padStart(2, '0')).join('')
}

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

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

// ------------------------------------------- signed listing-image upload
export async function getImageUploadSignature(env, auth, body) {
  requireRole(auth, ['superAdmin', 'storeManager'])
  const { cloud, key, secret } = cloudConfig(env)
  const animalCode = str(body?.animalCode, 'animalCode', { max: 40 })
  const timestamp = Math.floor(Date.now() / 1000)
  const params = { timestamp, folder: `pawmart/animals/${animalCode}` }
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
  // type=authenticated → asset is private; delivery requires a signed URL.
  const params = { timestamp, type: 'authenticated', folder: `pawmart/medical/${animalId}/${recordId}` }
  return {
    cloudName: cloud, apiKey: key, timestamp, ...params,
    signature: await cloudinarySignature(params, secret),
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloud}/image/upload`,
  }
}

// --------------------------------------- generateMedicalDocumentAccess
// Staff (vet/admin) always; customer only when they own a verified,
// customerVisible document for an animal they purchased.
export async function generateMedicalDocumentAccess(env, auth, body) {
  const { cloud, secret } = cloudConfig(env)
  const animalId = str(body?.animalId, 'animalId')
  const recordId = str(body?.recordId, 'recordId')
  const docId = str(body?.documentId, 'documentId')

  const docSnap = await getDoc(env, `animals/${animalId}/medicalRecords/${recordId}/documents/${docId}`)
  if (!docSnap.exists) throw new ApiError(404, 'Document not found.')
  const d = docSnap.data
  if (!d.publicId || d.storage !== 'cloudinary_authenticated') {
    throw new ApiError(409, 'Document has no private object to serve.')
  }

  const staff = ['superAdmin', 'storeManager', 'veterinarian'].some((r) => auth[r] === true)
  if (!staff) {
    if (d.status !== 'verified' || d.customerVisible !== true) {
      throw new ApiError(403, 'Not entitled to this document.')
    }
    // Purchaser entitlement: the customer owns an order containing this animal.
    const orders = await listWhere(env, 'orders', where('customerId', 'EQUAL', auth.uid))
    if (!orders.some((o) => (o.data.animalIds ?? []).includes(animalId))) {
      throw new ApiError(403, 'Not entitled to this document.')
    }
  }

  // Signed delivery URL — valid ~10 minutes.
  const expires = Math.floor(Date.now() / 1000) + 600
  const toSign = `image/authenticated/${d.publicId}${expires}`
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = b64url(await crypto.subtle.sign('HMAC', key, enc.encode(toSign))).slice(0, 8)
  const url = `https://res.cloudinary.com/${cloud}/image/authenticated/s--${sig}--/v1/${d.publicId}?_a=${expires}`
  await audit(env, auth.uid, 'medical_doc_access', 'medicalRecords', recordId, { animalId, docId })
  return { url, expiresAt: new Date(expires * 1000).toISOString() }
}

// Purchaser-facing list of shareable docs — rules only permit purchasers `get`,
// not `list`, so enumeration goes through the backend with a purchase check.
export async function listSharedMedicalDocuments(env, auth, body) {
  const animalId = str(body?.animalId, 'animalId')
  const orders = await listWhere(env, 'orders', where('customerId', 'EQUAL', auth.uid))
  const purchased = orders.some((o) => (o.data.animalIds ?? []).includes(animalId))
  const staff = ['superAdmin', 'storeManager', 'veterinarian'].some((r) => auth[r] === true)
  if (!purchased && !staff) throw new ApiError(403, 'Not entitled to documents for this animal.')

  const records = await listCollection(env, `animals/${animalId}/medicalRecords`)
  const docs = []
  for (const r of records) {
    const ds = await listCollection(env, `animals/${animalId}/medicalRecords/${r.id}/documents`)
    for (const d of ds) {
      if (staff || (d.data.status === 'verified' && d.data.customerVisible === true)) {
        docs.push({ recordId: r.id, documentId: d.id, filename: d.data.filename ?? null, format: d.data.format ?? null, status: d.data.status ?? null, customerVisible: d.data.customerVisible === true })
      }
    }
  }
  return { documents: docs }
}

// Register the uploaded document on the medical record (vet/admin only).
export async function registerMedicalDocument(env, auth, body) {
  requireRole(auth, ['superAdmin', 'storeManager', 'veterinarian'])
  const animalId = str(body?.animalId, 'animalId')
  const recordId = str(body?.recordId, 'recordId')
  const publicId = str(body?.publicId, 'publicId', { max: 200 })
  const docId = 'doc-' + crypto.randomUUID().slice(0, 8)
  const { serviceAccountToken } = await import('./jwt.js')
  const { docName, toFields } = await import('./firestore.js')
  const fields = toFields({
    storage: 'cloudinary_authenticated', publicId,
    filename: str(body?.filename, 'filename', { required: false, max: 200 }) ?? null,
    bytes: Number.isInteger(body?.bytes) ? body.bytes : null,
    format: str(body?.format, 'format', { required: false, max: 10 }) ?? null,
    status: 'pending_review', customerVisible: false, uploadedBy: auth.uid,
    uploadedAt: new Date(),
  })
  await fetch(`https://firestore.googleapis.com/v1/${docName(env, `animals/${animalId}/medicalRecords/${recordId}/documents/${docId}`)}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${await serviceAccountToken(env)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  })
  await audit(env, auth.uid, 'medical_doc_register', 'medicalRecords', recordId, { animalId, docId })
  return { documentId: docId }
}
