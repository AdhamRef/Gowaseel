import path from "path"
import { expect, test, type Page } from "@playwright/test"

/**
 * Phase 7 — responsive, RTL and accessibility pass on the public funnel.
 * axe-core (WCAG 2.0/2.1 A + AA) is injected from node_modules; serious or
 * critical violations fail the test. Public pages only.
 */
const AXE = path.resolve("node_modules/axe-core/axe.min.js")
const WIDTHS = [320, 375, 768, 1024, 1440]
const DRAFT = { v: 1, industry: "marketing-agencies", seller: "شركة تسويق", offer: "إدارة صفحات السوشيال ميديا", businessName: null, categoryKey: "restaurants", keywords: null, governorateKey: "giza", cityKey: null, count: 50, step: 4, source: "start", updatedAt: new Date().toISOString() }
const PAGES = ["/", "/for/marketing-agencies", "/start", "/pricing", "/auth/signup", "/auth/signin"]

async function prepare(page: Page, base: string) {
  await page.context().addCookies([{ name: "gw_consent", value: "a0m0", url: base }])
  await page.goto("/privacy")
  await page.evaluate((d) => localStorage.setItem("gw:campaign-draft", JSON.stringify(d)), DRAFT)
}

async function axe(page: Page) {
  await page.addScriptTag({ path: AXE })
  return page.evaluate(async () => {
    const r = await (window as unknown as { axe: { run: (ctx: unknown, opts: unknown) => Promise<{ violations: { id: string; impact: string; help: string; nodes: { target: string[] }[] }[] }> } }).axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    })
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, targets: v.nodes.slice(0, 5).map((n) => n.target.join(" ")) }))
  })
}

for (const p of PAGES) {
  test(`${p}: RTL + no horizontal scroll at 320–1440`, async ({ page, baseURL }) => {
    await prepare(page, baseURL!)
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width < 768 ? 812 : 900 })
      await page.goto(p)
      await page.waitForLoadState("networkidle").catch(() => {})
      expect(await page.locator("html").getAttribute("dir")).toBe("rtl")
      expect(await page.locator("html").getAttribute("lang")).toBe("ar")
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow, `${p} overflows at ${width}px`).toBeLessThanOrEqual(0)
    }
  })

  test(`${p}: WCAG 2.1 AA — no serious/critical axe violations`, async ({ page, baseURL }) => {
    await prepare(page, baseURL!)
    await page.setViewportSize({ width: 1440, height: 900 })
    // Final state of every entrance animation, so contrast is never measured mid-fade.
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.goto(p)
    await page.waitForLoadState("networkidle").catch(() => {})
    const v = await axe(page)
    const blocking = v.filter((x) => x.impact === "serious" || x.impact === "critical")
    expect(blocking, JSON.stringify(blocking, null, 1)).toEqual([])
  })
}

test("consent banner itself is accessible", async ({ page, context, baseURL }) => {
  await context.clearCookies()
  await page.goto("/")
  await expect(page.getByRole("dialog", { name: "الكوكيز اللي بنستخدمها" })).toBeVisible()
  const v = (await axe(page)).filter((x) => x.impact === "serious" || x.impact === "critical")
  expect(v, JSON.stringify(v, null, 1)).toEqual([])
  void baseURL
})

test("keyboard: Tab reaches the primary CTA with a visible focus ring; the /start flow works without a mouse", async ({ page, baseURL }) => {
  await prepare(page, baseURL!)
  await page.evaluate(() => localStorage.clear())
  await page.setViewportSize({ width: 1440, height: 900 })
  // Tab only once the page (and its client components) has loaded — earlier presses can be lost.
  await page.goto("/", { waitUntil: "networkidle" })
  let found = false
  for (let i = 0; i < 25 && !found; i++) {
    await page.keyboard.press("Tab")
    found = await page.evaluate(() => !!document.activeElement?.closest("[data-cta]"))
  }
  expect(found, "a data-cta link is reachable by Tab").toBe(true)
  const ring = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement
    const s = getComputedStyle(el)
    return (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== "none")
  })
  expect(ring, "focused CTA shows a focus indicator").toBeTruthy()

  // /start: answer step 1 (clients + area) and continue using the keyboard only.
  await page.goto("/start")
  const type = page.getByRole("button", { name: /مطاعم/ }).first()
  await type.focus()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("button", { name: "شيل مطاعم" })).toBeVisible()
  await page.locator("#gov").focus()
  await page.keyboard.press("Enter")
  await page.keyboard.type("الجيزة")
  await page.keyboard.press("Enter")
  await expect(page.locator("#gov")).toContainText("الجيزة")
  await page.getByRole("button", { name: /الخطوة اللي بعدها/ }).focus()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("heading", { name: "عرّفنا على شغلك في سطرين" })).toBeVisible()
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2")
  const chip = page.getByRole("radio", { name: "وكالة تسويق" })
  await chip.focus()
  await page.keyboard.press("Enter")
  await expect(chip).toHaveAttribute("aria-checked", "true")
})

test("forms: every input on signup and /start has an accessible name", async ({ page, baseURL }) => {
  await prepare(page, baseURL!)
  for (const p of ["/auth/signup", "/auth/signin", "/start"]) {
    await page.goto(p)
    const unnamed = await page.evaluate(() =>
      [...document.querySelectorAll("input:not([type=hidden]), select, textarea")]
        .filter((el) => {
          const e = el as HTMLInputElement
          const id = e.id
          const label = id ? document.querySelector(`label[for="${CSS.escape(id)}"]`) : null
          return !(e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || label || e.closest("label"))
        })
        .map((el) => el.outerHTML.slice(0, 120)),
    )
    expect(unnamed, p).toEqual([])
  }
})
