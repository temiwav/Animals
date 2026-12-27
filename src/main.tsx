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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
