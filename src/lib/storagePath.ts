// Storage path layout for the animal-images bucket:
//   {species}s/{breed-slug}/{animal-slug}/{unique}.{ext}
// e.g. dogs/german-shepherd/max/f3a9c1-hero.jpg
// Deterministic, URL-safe, collision-free. Storage paths are immutable once
// written — if the animal is renamed later the stored URL still resolves
// (the url column keeps the public URL, not a derived one).

/** lowercase, hyphenated, filesystem+URL safe. */
export function slugPart(input: string | null | undefined, fallback = 'unknown'): string {
  const s = String(input ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // strip combining diacritics (ô→o)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return s || fallback
}

const SAFE_EXT = /^(jpe?g|png|webp)$/i

/** Build the storage object key for an uploaded animal photograph.
 *  Never trusts the browser-supplied extension blindly — whitelist it. */
export function animalImagePath(opts: {
  animalType?: string | null
  breedSlug?: string | null
  animalName?: string | null
  filename?: string | null
  contentType?: string | null
  unique?: string
}): string {
  const species = `${slugPart(opts.animalType, 'animal')}s` // dog→dogs, cat→cats
  const breed = slugPart(opts.breedSlug, 'unclassified')
  const name = slugPart(opts.animalName, 'unnamed')
  const extFromName = String(opts.filename ?? '').split('.').pop() ?? ''
  const ext = SAFE_EXT.test(extFromName)
    ? extFromName.toLowerCase().replace('jpeg', 'jpg')
    : ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as Record<string, string>)[opts.contentType ?? ''] ?? 'jpg'
  const base = slugPart(String(opts.filename ?? '').replace(/\.[^.]+$/, ''), 'photo').slice(0, 40)
  const uid = opts.unique ?? crypto.randomUUID().slice(0, 8)
  return `${species}/${breed}/${name}/${uid}-${base}.${ext}`
}

/** Public URL for an object in the animal-images bucket. */
export function animalImagePublicUrl(supabaseUrl: string, path: string): string {
  return `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/animal-images/${path}`
}
