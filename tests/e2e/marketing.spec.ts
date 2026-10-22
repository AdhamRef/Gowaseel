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
      const cta = page.locator("section[aria-labelledby=hero-title] a[href='#try']").first()
      await expect(page.locator("#hero-title")).toBeInViewport()
      await expect(cta).toBeInViewport()
    }
  })

  test(`${path}: every illustration is labelled`, async ({ page }) => {
    await page.goto(path)
    expect(await page.locator("text=/مثال توضيحي|بيانات توضيحية/").count()).toBeGreaterThanOrEqual(2)
  })
}

test("industry landing preselects its audience in the builder", async ({ page }) => {
  await page.goto("/for/cctv-security#try")
  await expect(page.locator("#try-offer")).toHaveValue("تركيب وصيانة كاميرات المراقبة")
  await expect(page.locator("#try-keywords")).toHaveValue("محلات إلكترونيات")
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

test("mini builder: labelled preview, no provider/AI calls, hand-off keeps answers", async ({ page }) => {
  const api: string[] = []
  page.on("request", (r) => {
    const p = new URL(r.url()).pathname
    if (p.startsWith("/api/")) api.push(p)
  })
  await page.goto("/#try")
  await page.getByRole("button", { name: "شركة تسويق" }).click()
  await page.getByRole("button", { name: /شوف حملتك/ }).click()
  const card = page.locator("article", { hasText: "مثال توضيحي — مش نتايج حقيقية" })
  await expect(card).toBeVisible()
  expect(await card.innerText()).not.toMatch(/[0-9٠-٩]{3,}/)
  await page.getByRole("button", { name: /كمّل حملتك/ }).click()
  // The full preview (plain vs AI, package fit) comes before signup; the draft carries the answers.
  await page.waitForURL(/\/start\/preview$/)
  await expect(page.getByText("مثال توضيحي — مش نتايج حقيقية").first()).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem("gw:campaign-draft"))).toContain("restaurants")
  expect(api.filter((p) => p !== "/api/me" && p !== "/api/packages" && p !== "/api/events" && !p.startsWith("/api/auth"))).toEqual([])
})

test("sitemap and robots", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text()
  for (const p of PAGES.slice(1)) expect(sitemap).toContain(p)
  const robots = await (await request.get("/robots.txt")).text()
  expect(robots).toContain("Disallow: /dashboard")
})
