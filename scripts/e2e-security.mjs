// Browser-level security e2e for PawMart (unauthenticated surface).
// Verifies: public pages render, /admin* redirects to /login, no console
// errors, no redirect loops, no vercel.app hostname during navigation.
// Run: node scripts/e2e-security.mjs [baseUrl]
import { chromium } from 'playwright'

const BASE = process.argv[2] ?? 'https://www.pawmartpet.shop'
const results = []
const ok = (name, pass, detail = '') => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`) }

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
const consoleErrors = []
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
page.on('pageerror', (e) => consoleErrors.push(String(e)))

// 1. Public pages render
for (const path of ['/', '/cats', '/dogs', '/breeds', '/faq', '/shipping', '/privacy', '/terms', '/login', '/register']) {
  try {
    const res = await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded', timeout: 20000 })
    await page.waitForTimeout(1200)
    const visible = await page.locator('body').innerText()
    ok(`public ${path}`, res?.ok() && visible.trim().length > 50, `status ${res?.status()}`)
  } catch (e) { ok(`public ${path}`, false, String(e).slice(0, 80)) }
}

// 2. Admin routes redirect to /login for unauthenticated visitors
for (const path of ['/admin', '/admin/integrations', '/admin/orders', '/admin/animals']) {
  try {
    await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle', timeout: 25000 })
    await page.waitForTimeout(1500)
    const url = page.url()
    const text = await page.locator('body').innerText()
    const denied = url.includes('/login') || /access required|sign in|log in/i.test(text)
    const noAdminContent = !/integrations|orders management|staff/i.test(text) || denied
    ok(`unauth ${path} denied`, denied && noAdminContent, `landed on ${url}`)
  } catch (e) { ok(`unauth ${path} denied`, false, String(e).slice(0, 80)) }
}

// 3. Legacy alias
await page.goto(`${BASE}/admin/integration`, { waitUntil: 'networkidle', timeout: 25000 }).catch(() => {})
await page.waitForTimeout(800)
ok('/admin/integration alias', page.url().includes('/login') || page.url().includes('/admin/integrations'), page.url())

// 4. No vercel.app in any navigation target
await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 20000 })
const hrefs = await page.locator('a[href]').evaluateAll((els) => els.map((e) => e.getAttribute('href')))
ok('no vercel.app links', !hrefs.some((h) => h && h.includes('vercel.app')), `${hrefs.length} links scanned`)

// 5. Deployment-alias host redirects (separate navigation)
try {
  const res = await page.goto('https://animals-tfx6.vercel.app/admin/integrations?x=1', { waitUntil: 'networkidle', timeout: 25000 })
  await page.waitForTimeout(1500)
  ok('vercel.app alias redirects to canonical', page.url().startsWith('https://www.pawmartpet.shop'), `landed on ${page.url()} (status ${res?.status()})`)
} catch (e) { ok('vercel.app alias redirects to canonical', false, String(e).slice(0, 80)) }

// 6. API endpoints reject browser without token
const apiChecks = await page.evaluate(async () => {
  const out = {}
  for (const ep of ['generateAnimalListing', 'setIntegrationSecret', 'adminUpdateOrderStatus', 'refundPayment']) {
    try {
      const r = await fetch(`https://pawmart-api.pawmart.workers.dev/${ep}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
      })
      out[ep] = r.status
    } catch (e) { out[ep] = String(e).slice(0, 40) }
  }
  return out
})
for (const [ep, s] of Object.entries(apiChecks)) ok(`API ${ep} unauth → 401`, s === 401, `got ${s}`)

// 7. Console errors across the run
const realErrors = consoleErrors.filter((e) => !/favicon|net::|third-party|deprecat|401/.test(e))
ok('no fatal console errors', realErrors.length === 0, realErrors.slice(0, 2).join(' | ') || 'clean')

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
import('fs').then((fs) => fs.writeFileSync('qa/e2e-security.json', JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2)))
process.exit(failed.length ? 1 : 0)
