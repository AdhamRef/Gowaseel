import { expect, test } from "@playwright/test"

/**
 * Phase 2 (marketing) acceptance checks. Public pages only — safe against any
 * environment that serves the marketing site; no accounts are created.
 */
const PAGES = ["/", "/for/marketing-agencies", "/for/cctv-security", "/for/software-companies", "/for/b2b-suppliers"]

for (const path of PAGES) {
  test(`${path}: no horizontal scroll at 320/375/1440, hero + CTA above the fold`, async ({ page }) => {
    for (const width of [320, 375, 1440]) {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 812 })
      await page.goto(path)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow, `overflow at ${width}px`).toBeLessThanOrEqual(0)
      if (width === 320) continue
      const cta = page.locator("section[aria-labelledby=hero-title] a[data-cta=hero]").first()
      await expect(page.locator("#hero-title")).toBeInViewport()
      await expect(cta).toBeInViewport()
    }
  })

  test(`${path}: every illustration is labelled`, async ({ page }) => {
    await page.goto(path)
    expect(await page.locator("text=/مثال توضيحي|بيانات توضيحية/").count()).toBeGreaterThanOrEqual(2)
  })
}

/** Background colours that are opaque and LIGHT (any CSS colour syntax, resolved through a canvas). */
function lightSurfaces(selector: string) {
  const toRgba = (c: string) => {
    const cv = document.createElement("canvas")
    cv.width = cv.height = 1
    const x = cv.getContext("2d")!
    x.clearRect(0, 0, 1, 1)
    x.fillStyle = c
    x.fillRect(0, 0, 1, 1)
    return Array.from(x.getImageData(0, 0, 1, 1).data)
  }
  return Array.from(document.querySelectorAll<HTMLElement>(selector))
    .filter((el) => {
      const [r, g, b, a] = toRgba(getComputedStyle(el).backgroundColor)
      return a >= 128 && (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.35
    })
    .map((el) => el.id || el.getAttribute("aria-labelledby") || el.tagName)
}

for (const path of PAGES) {
  test(`${path}: light public theme — white browser bar, light header and hero`, async ({ page }) => {
    for (const width of [375, 1440]) {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 812 })
      await page.goto(path)
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", /#FFFFFF/i)
      await expect(page.locator(".theme-light").first()).toBeVisible()
      expect(await page.evaluate(lightSurfaces, "header, section[aria-labelledby=hero-title]"), `light header + hero at ${width}px`).toHaveLength(2)
    }
  })
}

test("/: header stays dark while scrolling; no audiences; no «عميل مؤهل»", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/")
  for (const id of ["trust", "pricing", "final"]) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded()
    expect(await page.evaluate(lightSurfaces, "header"), `header over #${id}`).toEqual([])
  }
  await expect(page.getByText("معمول لكل اللي بيبيع")).toHaveCount(0)
  await expect(page.locator("a[data-cta=audience]")).toHaveCount(0)
  await expect(page.getByText("عميل مؤهل")).toHaveCount(0)
})

test("industry landing preselects its audience in the builder", async ({ page }) => {
  await page.goto("/for/cctv-security")
  await page.locator("[data-cta=hero]").click()
  await page.waitForURL(/\/start\?industry=cctv-security/)
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("gw:campaign-draft") ?? ""))
    .toContain("تركيب وصيانة كاميرات المراقبة")
  expect(await page.evaluate(() => localStorage.getItem("gw:campaign-draft"))).toContain("محلات إلكترونيات")
})

test("unknown or non-landing audiences are not found", async ({ page }) => {
  await page.goto("/for/freelancers")
  await expect(page.getByText("This page could not be found")).toBeVisible()
})

test("UTM params are captured into the first-party attribution cookie", async ({ page, context }) => {
  await page.goto("/?utm_source=facebook&utm_campaign=agencies")
  // Captured client-side right after hydration.
  await expect
    .poll(async () => decodeURIComponent((await context.cookies()).find((c) => c.name === "gw_attr")?.value ?? ""))
    .toContain("facebook")
})

test("one journey: every primary CTA opens the campaign builder, no second builder", async ({ page }) => {
  const api: string[] = []
  page.on("request", (r) => {
    const p = new URL(r.url()).pathname
    if (p.startsWith("/api/")) api.push(p)
  })
  await page.goto("/")
  // Primary actions only: the founder card and the hero founder line open a chat.
  const hrefs = await page.locator("a[data-cta]:not([data-cta=founder]):not([data-cta=hero-founder])").evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""))
  expect(hrefs.length).toBeGreaterThanOrEqual(4)
  for (const h of hrefs) expect(h, h).toMatch(/^\/start(\?|$)/)
  await expect(page.locator("#try")).toHaveCount(0)
  await expect(page.locator("main form")).toHaveCount(0)
  // The landing page makes no provider/AI calls.
  expect(api.filter((p) => p !== "/api/me" && p !== "/api/packages" && p !== "/api/events" && !p.startsWith("/api/auth"))).toEqual([])
})

test("sitemap and robots", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text()
  for (const p of PAGES.slice(1)) expect(sitemap).toContain(p)
  const robots = await (await request.get("/robots.txt")).text()
  expect(robots).toContain("Disallow: /dashboard")
})
