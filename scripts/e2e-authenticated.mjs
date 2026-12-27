// Authenticated e2e for PawMart — customer + superAdmin suites.
// Credentials come from qa/test-credentials.json (gitignored):
//   { "customer": {"email": "…", "password": "…"},
//     "admin":    {"email": "…", "password": "…"} }
// Missing entries → the suite reports BLOCKED, never fails silently.
// Run: node scripts/e2e-authenticated.mjs [baseUrl]
import { chromium } from 'playwright'
import fs from 'node:fs'

const BASE = process.argv[2] ?? 'https://www.pawmartpet.shop'
const CREDS_FILE = 'qa/test-credentials.json'
const results = []
const record = (name, status, detail = '') => {
  results.push({ name, status, detail })
  console.log(`${status.padEnd(8)} ${name}${detail ? ' — ' + detail : ''}`)
}

const creds = fs.existsSync(CREDS_FILE) ? JSON.parse(fs.readFileSync(CREDS_FILE, 'utf8')) : {}
const browser = await chromium.launch()

async function login(email, password) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle', timeout: 30000 })
  await page.fill('input[type="email"]', email)
  await page.fill('input[type="password"]', password)
  await page.click('button[type="submit"]')
  await page.waitForTimeout(4000)
  const url = page.url()
  const ok = !url.includes('/login')
  return { ctx, page, ok, url }
}


// ----------------------------------------------------------- CUSTOMER
if (!creds.customer?.email) {
  record('customer suite', 'BLOCKED', 'no qa/test-credentials.json customer entry')
} else {
  const { ctx, page, ok, url } = await login(creds.customer.email, creds.customer.password)
  record('customer login', ok ? 'PASS' : 'FAIL', url)
  if (ok) {
    for (const p of ['/cats', '/dogs', '/breeds']) {
      const r = await page.goto(`${BASE}${p}`, { waitUntil: 'domcontentloaded', timeout: 20000 })
      const text = await page.locator('body').innerText()
      record(`customer ${p}`, r?.ok() && text.trim().length > 50 ? 'PASS' : 'FAIL', `status ${r?.status()}`)
    }
    for (const p of ['/admin', '/admin/integrations']) {
      await page.goto(`${BASE}${p}`, { waitUntil: 'networkidle', timeout: 25000 })
      const text = await page.locator('body').innerText()
      const denied = /access required|administrator/i.test(text) && !/integrations|order management/i.test(text.replace(/access required|administrator/gi, ''))
      record(`customer ${p} denied`, denied ? 'PASS' : 'FAIL')
    }
    // Authenticated API calls with the real session token — forged role
    // claims in the body must be ignored by the Worker (staff_roles only).
    const token = await page.evaluate(() => {
      const k = Object.keys(localStorage).find((k) => k.includes('auth-token'))
      return k ? JSON.parse(localStorage.getItem(k))?.access_token : null
    })
    for (const ep of ['adminUpdateOrderStatus', 'setIntegrationSecret', 'generateAnimalListing', 'refundPayment']) {
      const s = await page.evaluate(async ([ep, token]) => {
        const r = await fetch(`https://pawmart-api.pawmart.workers.dev/${ep}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ roles: ['superAdmin'], role: 'superAdmin' }), // forged claims — must be ignored
        })
        return r.status
      }, [ep, token])
      record(`customer API ${ep} + forged role → 403`, s === 403 ? 'PASS' : 'FAIL', `got ${s}`)
    }
    await ctx.close()
  }
}

// ----------------------------------------------------------- SUPERADMIN
if (!creds.admin?.email) {
  record('superAdmin suite', 'BLOCKED', 'no qa/test-credentials.json admin entry')
} else {
  const { ctx, page, ok, url } = await login(creds.admin.email, creds.admin.password)
  record('superAdmin login', ok ? 'PASS' : 'FAIL', url)
  if (ok) {
    for (const p of ['/admin', '/admin/integrations', '/admin/orders', '/admin/animals']) {
      await page.goto(`${BASE}${p}`, { waitUntil: 'networkidle', timeout: 30000 })
      const text = await page.locator('body').innerText()
      const denied = /administrator access required/i.test(text)
      record(`superAdmin ${p} allowed`, !denied ? 'PASS' : 'FAIL', denied ? 'denied!' : '')
    }
    const token = await page.evaluate(() => {
      const k = Object.keys(localStorage).find((k) => k.includes('auth-token'))
      return k ? JSON.parse(localStorage.getItem(k))?.access_token : null
    })
    const s = await page.evaluate(async (token) => {
      const r = await fetch('https://pawmart-api.pawmart.workers.dev/getIntegrationStatus', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: '{}',
      })
      return r.status
    }, token)
    record('superAdmin getIntegrationStatus → 200', s === 200 ? 'PASS' : 'FAIL', `got ${s}`)
    await ctx.close()
  }
}

await browser.close()
fs.writeFileSync('qa/e2e-authenticated.json', JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2))
const tally = (s) => results.filter((r) => r.status === s).length
console.log(`\nPASS ${tally('PASS')} · FAIL ${tally('FAIL')} · BLOCKED ${tally('BLOCKED')}`)
