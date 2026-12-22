import { expect, test, type Page } from "@playwright/test"

/**
 * AI audience-plan onboarding acceptance checks. Public pages only — no
 * accounts are created, so this is safe against any environment. In CI the
 * AI is off, so plans come from the deterministic fallback (same UI).
 */
const ALLOWED_API = (p: string) => p === "/api/me" || p === "/api/packages" || p.startsWith("/api/auth") || p === "/api/events" || p.startsWith("/api/plans")
const PROVIDER = /outscraper|google\s*maps|خرائط\s*جوجل|scrap/i

function trackApi(page: Page) {
  const calls: string[] = []
  page.on("request", (r) => {
    const p = new URL(r.url()).pathname
    if (p.startsWith("/api/")) calls.push(`${r.method()} ${p}`)
  })
  return calls
}

const next = (page: Page) => page.getByRole("button", { name: /الخطوة اللي بعدها/ }).click()
const progress = (page: Page) => page.getByRole("progressbar").getAttribute("aria-valuenow")

async function pickGovernorate(page: Page, name: string) {
  await page.locator("#gov").click()
  await page.getByRole("option", { name }).first().click()
}

test.beforeEach(async ({ page }) => {
  await page.goto("/start")
  await page.evaluate(() => localStorage.clear())
  await page.context().clearCookies()
})

test("two short steps → one plan request → reveal with pricing; reopening never generates again", async ({ page }) => {
  const api = trackApi(page)
  await page.goto("/start")

  // 1 — clients + area
  await expect(page.getByRole("heading", { name: "مين العملاء اللي عايز توصلهم؟" })).toBeVisible()
  expect(await progress(page)).toBe("1")
  await page.getByRole("button", { name: /مطاعم/ }).first().click()
  await pickGovernorate(page, "الجيزة")
  // Picking never calls the server; refresh keeps the answers.
  expect(api.filter((c) => c.includes("/api/plans"))).toEqual([])
  await page.reload()
  await expect(page.getByRole("button", { name: "شيل مطاعم" })).toBeVisible()
  await next(page)

  // 2 — the business + priority
  await expect(page.getByRole("heading", { name: "عرّفنا على شغلك في سطرين" })).toBeVisible()
  expect(await progress(page)).toBe("2")
  await page.getByRole("radio", { name: "وكالة تسويق" }).click()
  await page.locator("#offer").fill("إدارة سوشيال ميديا وإعلانات ممولة للمطاعم")
  await page.getByRole("button", { name: "غيّر" }).click()
  await page.getByRole("radio", { name: /تحسين ظهورهم الرقمي/ }).click()
  await page.getByRole("button", { name: /جهّز خطتي/ }).click()

  // Reveal
  await page.waitForURL(/\/start\/plan\/[a-f0-9]{24}$/)
  await expect(page.getByRole("heading", { level: 1 })).toContainText("الجيزة")
  await expect(page.getByText("أولوية للعملاء اللي مالهمش موقع إلكتروني مسجّل")).toBeVisible()
  await expect(page.getByRole("heading", { name: "خطتك جاهزة. اختار حجم الحملة اللي يناسبك." })).toBeVisible()
  const text = await page.locator("main, body").first().innerText()
  expect(text).not.toMatch(PROVIDER)

  const generated = api.filter((c) => /POST \/api\/plans\/[a-f0-9]{24}\/generate/.test(c)).length
  expect(generated).toBe(1)
  // Reopening the saved plan: GET only.
  await page.reload()
  await expect(page.getByText("أولوية للعملاء اللي مالهمش موقع إلكتروني مسجّل")).toBeVisible()
  expect(api.filter((c) => /POST \/api\/plans\/[a-f0-9]{24}\/generate/.test(c)).length).toBe(1)

  // A package CTA goes to signup and comes back to this plan.
  await page.getByRole("link", { name: /ابدأ دلوقتي|احجز العرض|اختار باقة النمو|ابدأ التوسع/ }).first().click()
  await page.waitForURL(/\/auth\/signup\?callbackUrl=/)
  expect(decodeURIComponent(new URL(page.url()).searchParams.get("callbackUrl") ?? "")).toMatch(/^\/start\/continue\?plan=[a-f0-9]{24}&package=/)

  expect(api.map((c) => c.split(" ")[1]).filter((p) => !ALLOWED_API(p))).toEqual([])
})

test("industry pages and ?q= prefill the answers", async ({ page }) => {
  await page.goto("/start?q=" + encodeURIComponent("تركيب كاميرات مراقبة"))
  await expect(page.getByRole("heading", { name: "مين العملاء اللي عايز توصلهم؟" })).toBeVisible()
  await page.getByRole("button", { name: /مطاعم/ }).first().click()
  await pickGovernorate(page, "الجيزة")
  await next(page)
  await expect(page.locator("#offer")).toHaveValue("تركيب كاميرات مراقبة")
})

test("continue requires an account; an unknown plan shows a friendly message", async ({ page }) => {
  await page.goto("/start/continue")
  await page.waitForURL(/\/auth\/signup\?callbackUrl=%2Fstart%2Fcontinue/)
  await page.goto("/start/plan/0123456789abcdef01234567")
  await expect(page.getByText("الخطة دي مش موجودة أو مش بتاعتك.")).toBeVisible()
})

test("no horizontal scroll on /start at 320 and 375", async ({ page }) => {
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 812 })
    await page.goto("/start")
    await expect(page.getByRole("heading", { name: "مين العملاء اللي عايز توصلهم؟" })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  }
})
