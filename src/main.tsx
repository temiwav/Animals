import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

// Canonical domain: the production Vercel deployment alias must never serve
// the storefront — send it to www.pawmartpet.shop (path/query preserved).
// Per-branch/preview hostnames are unaffected.
if (location.hostname === 'animals-tfx6.vercel.app') {
  location.replace(`https://www.pawmartpet.shop${location.pathname}${location.search}${location.hash}`)
}

// A lazy chunk can go missing when cached HTML references a previous deploy's
// hashed assets. Vite emits vite:preloadError — reload once to fetch the
// current HTML/chunks. Guarded by sessionStorage so it can never loop.
window.addEventListener('vite:preloadError', () => {
  if (sessionStorage.getItem('paw-chunk-reload')) return
  sessionStorage.setItem('paw-chunk-reload', '1')
  location.reload()
})
window.addEventListener('load', () => sessionStorage.removeItem('paw-chunk-reload'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
