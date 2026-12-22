import { expect, test, type Page } from "@playwright/test"

/**
 * Phase 6 (consent, tracking, A/B) on public pages. /api/events is
 * intercepted in the browser and answered locally, so no test event ever
 * reaches the database behind the dev server.
 */
async function interceptEvents(page: Page) {
  const sent: { name: string; props: Record<string, unknown> }[] = []
  const meta: string[] = []
  await page.route("**/api/events", async (route) => {
    const body = route.request().postDataJSON() as { events: { name: string; props: Record<string, unknown> }[] }
    sent.push(...body.events)
    await route.fulfill({ status: 202, contentType: "application/json", body: '{"accepted":1}' })
  })
  page.on("request", (r) => {
    if (/facebook\.(net|com)/.test(r.url())) meta.push(r.url())
  })
  return { sent, meta }
}

test("consent banner: «الضروري بس» → no analytics events and no Meta requests", async ({ page, context }) => {
  await context.clearCookies()
  const { sent, meta } = await interceptEvents(page)
  await page.goto("/")
  const banner = page.getByRole("dialog", { name: "الكوكيز اللي بنستخدمها" })
  await expect(banner).toBeVisible()
  await banner.getByRole("button", { name: "الضروري بس" }).click()
  await expect(banner).toBeHidden()
  expect((await context.cookies()).find((c) => c.name === "gw_consent")?.value).toBe("a0m0")
  await page.goto("/for/marketing-agencies")
  await page.locator("[data-cta=hero]").first().click()
  await page.waitForTimeout(500)
  expect(sent).toEqual([])
  expect(meta).toEqual([])
  expect((await context.cookies()).find((c) => c.name === "gw_aid")).toBeUndefined()
})

test("analytics consent → landing view, CTA click and onboarding events (sanitized, once)", async ({ page, context }) => {
  await context.clearCookies()
  const { sent, meta } = await interceptEvents(page)
  await page.goto("/")
  await page.getByRole("dialog").getByRole("button", { name: "اختار بنفسك" }).click()
  await page.getByRole("checkbox", { name: /تحليلات/ }).check()
  await page.getByRole("checkbox", { name: /تسويق/ }).uncheck()
  await page.getByRole("button", { name: "احفظ اختياري" }).click()
  expect((await context.cookies()).find((c) => c.name === "gw_consent")?.value).toBe("a1m0")

  await page.goto("/for/marketing-agencies")
  await expect.poll(() => sent.filter((e) => e.name === "landing_page_view").length).toBeGreaterThanOrEqual(1)
  await page.reload()
  await page.waitForTimeout(400)
  expect(sent.filter((e) => e.name === "landing_page_view" && e.props.industry === "marketing-agencies")).toHaveLength(1)

  await page.locator("[data-cta=header]").first().click()
  await expect.poll(() => sent.some((e) => e.name === "primary_cta_click" && e.props.placement === "header")).toBe(true)

  await page.evaluate(() => localStorage.clear())
  await page.goto("/start")
  await expect.poll(() => sent.filter((e) => e.name === "onboarding_started").length).toBe(1)
  await page.getByRole("button", { name: /مطاعم/ }).first().click()
  await page.locator("#gov").click()
  await page.getByRole("option", { name: "الجيزة" }).first().click()
  await page.getByRole("button", { name: /الخطوة اللي بعدها/ }).click()
  await page.getByRole("radio", { name: "وكالة تسويق" }).click()
  await page.locator("#offer").fill("إدارة سوشيال ميديا للمطاعم")
  await page.getByRole("button", { name: /جهّز خطتي/ }).click()
  // No brief text in analytics: only the industry label and the category key.
  await expect.poll(() => sent.find((e) => e.name === "business_details_completed")?.props).toEqual({ industry: "وكالة تسويق", category: "restaurants" })
  expect(JSON.stringify(sent)).not.toMatch(/@|\d{7,}/)
  // Analytics only — Meta stays off (marketing not allowed, and no pixel id configured).
  expect(meta).toEqual([])
})

test("A/B assignment: one sticky arm per experiment, hero renders the assigned arm", async ({ page, context }) => {
  await context.clearCookies()
  await context.addCookies([{ name: "gw_consent", value: "a0m0", url: "http://localhost:3000" }])
  await page.goto("/")
  const exp = (await context.cookies()).find((c) => c.name === "gw_exp")?.value ?? ""
  expect(decodeURIComponent(exp)).toMatch(/^heroV4:[AC]$/)
  const hero = decodeURIComponent(exp).match(/heroV4:([AC])/)![1]
  const headline = hero === "A" ? "عملاء جداد لشغلك" : "بطّل تدوّر على عملاء"
  await expect(page.locator("#hero-title")).toContainText(headline)
  await page.reload()
  expect((await context.cookies()).find((c) => c.name === "gw_exp")?.value).toBe(exp)

  // Forced arm (e.g. from a shared link cookie) is respected.
  await context.addCookies([{ name: "gw_exp", value: "heroV4:C", url: "http://localhost:3000" }])
  await page.goto("/")
  await expect(page.locator("#hero-title")).toContainText("بطّل تدوّر على عملاء")
  await expect(page.locator("[data-cta=hero]")).toContainText("جهّز قايمة عملائي")
})

test("footer «إعدادات الكوكيز» reopens the choices", async ({ page, context }) => {
  await context.clearCookies()
  await context.addCookies([{ name: "gw_consent", value: "a0m0", url: "http://localhost:3000" }])
  await page.goto("/pricing")
  await expect(page.getByRole("dialog", { name: "الكوكيز اللي بنستخدمها" })).toBeHidden()
  await page.getByRole("button", { name: "إعدادات الكوكيز" }).click()
  await expect(page.getByRole("dialog", { name: "الكوكيز اللي بنستخدمها" })).toBeVisible()
  await expect(page.getByRole("button", { name: "احفظ اختياري" })).toBeVisible()
})
