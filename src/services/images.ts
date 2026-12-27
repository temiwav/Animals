// Staff image management. Two sources:
//  1. Bundled inventory (public/images/) — always available, licensed, no upload.
//  2. Cloudinary SIGNED uploads — the Worker issues a short-lived signature for
//     staff roles only; the API secret never reaches the browser. Unsigned
//     public presets are deliberately not used (abuseable by anyone).
// Requires the deployed Worker + Cloudinary secrets; otherwise the upload
// button is disabled and the library picker is used instead.
// Private veterinary documents use the separate authenticated-upload flow —
// never public image URLs.

import { callApi } from './api'
import { supabase } from '@/lib/supabase'
import { animalImagePath, animalImagePublicUrl } from '@/lib/storagePath'
import { IMAGE_INVENTORY } from '@/data/imageInventory'

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export function validateImageFile(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) return 'Only JPEG, PNG or WebP images are accepted.'
  if (file.size <= 0) return 'File appears to be empty.'
  if (file.size > MAX_IMAGE_BYTES) return 'Image exceeds 8 MB.'
  return null
}

// ------------------------------------------------- Supabase Storage uploads
// Animal catalogue photos go to the public `animal-images` bucket organised as
// {species}s/{breed}/{animal-name}/{unique}.{ext}. Storage RLS restricts writes
// to staff (migration 0017); reads are public — catalogue images are already
// publicly listed in animal_images.

export interface StoredAnimalImage {
  url: string
  storagePath: string
  originalName: string
  contentType: string
  sizeBytes: number
}

export async function uploadAnimalImage(
  file: File,
  meta: { animalType?: string; breedSlug?: string; animalName?: string },
): Promise<StoredAnimalImage> {
  const err = validateImageFile(file)
  if (err) throw new Error(err)
  if (!supabase) throw new Error('Storage is not configured.')
  const path = animalImagePath({ ...meta, filename: file.name, contentType: file.type })
  const { error } = await supabase.storage.from('animal-images').upload(path, file, {
    contentType: file.type, upsert: false, cacheControl: '31536000',
  })
  if (error) {
    if (/row-level security|not authorized|permission/i.test(error.message)) {
      throw new Error('Upload denied — your account needs a staff role for image uploads.')
    }
    throw new Error(`Upload failed: ${error.message}`)
  }
  const base = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? ''
  return {
    url: animalImagePublicUrl(base, path),
    storagePath: path,
    originalName: file.name,
    contentType: file.type,
    sizeBytes: file.size,
  }
}

/** Remove a stored object (only for rows that came from the bucket). */
export async function removeStoredAnimalImage(storagePath: string): Promise<void> {
  if (!supabase || !storagePath) return
  await supabase.storage.from('animal-images').remove([storagePath]).catch(() => {})
}

export interface UploadedImage {
  url: string
  publicId: string
  width: number
  height: number
  bytes: number
  format: string
}

interface Signature {
  cloudName: string; apiKey: string; timestamp: number
  folder: string; type?: string; signature: string; uploadUrl: string
}

async function signedUpload(file: File, endpoint: string, params: Record<string, string>): Promise<UploadedImage> {
  const err = validateImageFile(file)
  if (err) throw new Error(err)
  const sig = await callApi<Record<string, string>, Signature>(endpoint, params)
  const form = new FormData()
  form.append('file', file)
  form.append('api_key', sig.apiKey)
  form.append('timestamp', String(sig.timestamp))
  form.append('signature', sig.signature)
  form.append('folder', sig.folder)
  if (sig.type) form.append('type', sig.type)
  const res = await fetch(sig.uploadUrl, { method: 'POST', body: form })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error?.message ?? 'Upload failed.')
  return { url: data.secure_url, publicId: data.public_id, width: data.width, height: data.height, bytes: data.bytes, format: data.format }
}

/** Public listing image (staff signature). */
export const uploadImage = (file: File, animalCode: string) =>
  signedUpload(file, 'getImageUploadSignature', { animalCode })

/** PRIVATE medical document — delivered only via signed URLs (type=authenticated). */
export const uploadMedicalDocument = (file: File, animalId: string, recordId: string) =>
  signedUpload(file, 'getMedicalUploadSignature', { animalId, recordId })

/** Bundled inventory filtered by species (and optionally breed). */
export const inventoryFor = (animalType?: string, breedSlug?: string) =>
  IMAGE_INVENTORY.filter((i) => (!animalType || i.animalType === animalType) && (!breedSlug || i.breedSlug === breedSlug))


/** Store logo — brand folder, superAdmin/storeManager signature. */
export const uploadBrandImage = (file: File) =>
  signedUpload(file, 'getImageUploadSignature', { brand: 'true' })
