import { useEffect } from 'react'

const DEFAULT_TITLE = 'PawMart — Happy pets, happy life'
const DEFAULT_DESC = 'PawMart — discover dogs and cats with individual veterinary documentation.'

function setMeta(attr: 'name' | 'property', key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', value)
}

/** Per-page SEO/social metadata for the SPA — restores defaults on unmount. */
export function useDocumentMeta(meta: { title?: string; description?: string; image?: string } | null) {
  useEffect(() => {
    if (!meta?.title) return
    const prevTitle = document.title
    document.title = meta.title
    setMeta('name', 'description', meta.description ?? DEFAULT_DESC)
    setMeta('property', 'og:title', meta.title)
    setMeta('property', 'og:description', meta.description ?? DEFAULT_DESC)
    if (meta.image) setMeta('property', 'og:image', meta.image)
    setMeta('property', 'og:type', 'website')
    return () => { document.title = prevTitle || DEFAULT_TITLE }
  }, [meta?.title, meta?.description, meta?.image])
}
