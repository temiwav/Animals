// Staff image management. Two sources:
//  1. Bundled inventory (public/images/) — always available, licensed, no upload.
//  2. Cloudinary unsigned uploads — only when VITE_CLOUDINARY_* is configured
//     (free tier: 25 credits/mo, commercial use OK, no card). Otherwise upload
//     is disabled and the UI says so honestly.
// Private veterinary documents are NEVER uploaded here.

import { IMAGE_INVENTORY } from '@/data/imageInventory'

const CLOUD = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined
const PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined

export const uploadConfigured = Boolean(CLOUD && PRESET)

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export function validateImageFile(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) return 'Only JPEG, PNG or WebP images are accepted.'
  if (file.size > MAX_IMAGE_BYTES) return 'Image exceeds 8 MB.'
  return null
}

export interface UploadedImage {
  url: string
  publicId: string
  width: number
  height: number
  bytes: number
  format: string
}

/** Unsigned Cloudinary upload — no secret in the browser (preset-gated). */
export async function uploadImage(file: File, animalCode: string): Promise<UploadedImage> {
  if (!uploadConfigured) throw new Error('Image uploads are not configured — select from the project image library instead.')
  const err = validateImageFile(file)
  if (err) throw new Error(err)
  const form = new FormData()
  form.append('file', file)
  form.append('upload_preset', PRESET!)
  form.append('folder', `pawmart/animals/${animalCode}`)
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`, { method: 'POST', body: form })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error?.message ?? 'Upload failed.')
  return { url: data.secure_url, publicId: data.public_id, width: data.width, height: data.height, bytes: data.bytes, format: data.format }
}

/** Bundled inventory filtered by species (and optionally breed). */
export const inventoryFor = (animalType?: string, breedSlug?: string) =>
  IMAGE_INVENTORY.filter((i) => (!animalType || i.animalType === animalType) && (!breedSlug || i.breedSlug === breedSlug))
