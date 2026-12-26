// Viewport audit — loads key routes at each device size, checks for horizontal
// overflow and invisible main content, saves screenshots to qa/screens/.
// Usage: node scripts/viewport-audit.mjs [baseUrl]
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const BASE = process.argv[2] ?? 'https://www.pawmartpet.shop'
const VIEWPORTS = [
  ['mobile-375', 375, 812], ['mobile-390', 390, 844], ['tablet-768', 768, 1024],
  ['laptop-1280', 1280, 800], ['laptop-1366', 1366, 768],
  ['desktop-1440', 1440, 900], ['wide-1920', 1920, 1080],
]
const ROUTES = ['/', '/cats', '/dogs', '/breeds', '/shop', '/about', '/faq', '/shipping', '/login', '/admin']

await mkdir('qa/screens', { recursive: true })
const browser = await chromium.launch()
const results = []

for (const [name, w, h] of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } })
  const page = await ctx.newPage()
  for (const route of ROUTES) {
    const shot = `qa/screens/${name}-${route.replace(/\//g, '_') || 'home'}.png`
    try {
      const res = await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30_000 })
      await page.waitForTimeout(2000)
      const diag = await page.evaluate(() => {
        const docW = document.documentElement.scrollWidth
        const winW = window.innerWidth
        const el = document.querySelector('main') ?? document.querySelector('#root > *')
        const mr = el?.getBoundingClientRect()
        // find elements overflowing the viewport horizontally
        const overflow = [...document.querySelectorAll('body *')]
          .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > winW + 4 || r.left < -4) && !['fixed'].includes(getComputedStyle(el).position) })
          .slice(0, 5).map((el) => `${el.tagName}.${String(el.className).slice(0, 40)}`)
        return { docW, winW, hOverflow: docW > winW + 2, mainVisible: !!mr && mr.width > 100 && mr.height > 50, overflow }
      })
      const status = res?.status() ?? 0
      const ok = status === 200 && !diag.hOverflow && diag.mainVisible
      results.push({ viewport: name, route, status, ok, ...diag })
      console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${route} — status ${status}${diag.hOverflow ? ' H-OVERFLOW ' + diag.docW + 'px ' + JSON.stringify(diag.overflow) : ''}${diag.mainVisible ? '' : ' MAIN-INVISIBLE'}`)
      if (['laptop-1366', 'mobile-375', 'desktop-1440'].includes(name)) await page.screenshot({ path: shot, fullPage: false })
    } catch (e) {
      results.push({ viewport: name, route, status: 0, ok: false, error: e.message })
      console.log(`FAIL ${name} ${route} — ${e.message.slice(0, 120)}`)
    }
  }
  await ctx.close()
}
await browser.close()
const fails = results.filter((r) => !r.ok)
console.log(`\n${results.length - fails.length}/${results.length} checks passed`)
await import('node:fs/promises').then((fs) => fs.writeFile('qa/viewport-audit.json', JSON.stringify(results, null, 2)))
process.exit(fails.length ? 1 : 0)
