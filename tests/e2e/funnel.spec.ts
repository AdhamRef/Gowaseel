import { expect, test, type Page } from "@playwright/test"

/**
 * Phase 3 (public onboarding + preview) acceptance checks. Public pages only —
 * no accounts are created, so this is safe against any environment.
 */
const ALLOWED_API = (p: string) => p === "/api/me" || p === "/api/packages" || p.startsWith("/api/auth")

function trackApi(page: Page) {
  const calls: string[] = []
  page.on("request", (r) => {
    const p = new URL(r.url()).pathname
    if (p.startsWith("/api/")) calls.push(p)
  })
  return calls
}

const next = (page: Page) => page.getByRole("button", { name: /كمّل للخطوة اللي بعدها/ }).click()
const progress = (page: Page) => page.getByRole("progressbar").getAttribute("aria-valuenow")

test.beforeEach(async ({ page }) => {
  await page.goto("/start")
  await page.evaluate(() => localStorage.clear())
  await page.context().clearCookies()
})

test("five screens with progress, back and autosave — then a labelled preview, zero provider/AI calls", async ({ page }) => {
  const api = trackApi(page)
  await page.goto("/start")

  // 1 — seller
  await expect(page.getByRole("heading", { name: "إنت بتبيع إيه؟" })).toBeVisible()
  expect(await progress(page)).toBe("1")
  await page.getByRole("radio", { name: /شركة تسويق/ }).click()
  await next(page)

  // 2 — offer (typed by the visitor)
  await expect(page.getByRole("heading", { name: /إيه أهم خدمة/ })).toBeVisible()
  expect(await progress(page)).toBe("2")
  await page.locator("#offer").fill("إدارة صفحات السوشيال ميديا للمطاعم")

  // Refresh keeps answers and the screen.
  await page.reload()
  await expect(page.locator("#offer")).toHaveValue("إدارة صفحات السوشيال ميديا للمطاعم")
  await next(page)

  // 3 — target
  await expect(page.getByRole("heading", { name: /مين الشركات/ })).toBeVisible()
  await page.getByRole("radio", { name: /مطاعم/ }).first().click()
  await next(page)

  // 4 — area; back returns to the target with the answer kept.
  await expect(page.getByRole("heading", { name: /أنهي منطقة/ })).toBeVisible()
  expect(await progress(page)).toBe("4")
  await page.getByRole("button", { name: "رجوع" }).click()
  await expect(page.getByRole("radio", { name: /مطاعم/ }).first()).toHaveAttribute("aria-checked", "true")
  await next(page)
  await page.locator("#gov").selectOption("giza")
  await next(page)

  // 5 — summary
  await expect(page.getByRole("heading", { name: /دي الحملة اللي هنجهزهالك/ })).toBeVisible()
  expect(await progress(page)).toBe("5")
  await expect(page.getByText(/هنساعدك تبحث عن مطاعم في الجيزة/)).toBeVisible()
  await page.getByRole("button", { name: /شوف شكل النتايج/ }).click()

  // Preview
  await page.waitForURL(/\/start\/preview$/)
  await expect(page.getByText("مثال توضيحي — مش نتايج حقيقية").first()).toBeVisible()
  const rows = page.locator("table tbody tr")
  await expect(rows).toHaveCount(4)
  for (const t of await rows.allInnerTexts()) expect(t).toContain("مثال")
  await expect(page.getByText("الفرق بين «بيانات فقط» و«AI Prospecting»")).toBeVisible()
  // No result counts or invented numbers anywhere outside the size picker.
  const texts = await page.locator("main").evaluate((m) => {
    const out: string[] = []
    const walk = document.createTreeWalker(m, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      // The size picker shows the size the visitor chooses — not a result count.
      if (!n.parentElement?.closest("section[aria-labelledby=size-title]")) out.push(n.textContent ?? "")
    }
    return out
  })
  for (const t of texts) expect(t).not.toMatch(/[0-9٠-٩]{2,}/)
  expect(texts.join(" ")).not.toMatch(/نتيجة متاحة|لقينا/)

  // Campaign size is saved to the draft.
  await page.getByRole("radio", { name: "100" }).click()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("gw:campaign-draft") ?? "{}").count)).toBe(100)

  // CTA → signup, then /start/continue applies the draft.
  await page.getByRole("button", { name: /كمّل حملتك وشوف النتايج/ }).click()
  await page.waitForURL(/\/auth\/signup\?callbackUrl=/)
  expect(decodeURIComponent(new URL(page.url()).searchParams.get("callbackUrl") ?? "")).toBe("/start/continue")
  expect((await page.context().cookies()).find((c) => c.name === "gw_draft")?.value).toBe("1")

  expect(api.filter((p) => !ALLOWED_API(p))).toEqual([])
})

test("industry pages and ?q= prefill the builder", async ({ page }) => {
  await page.goto("/start?industry=marketing-agencies")
  // Every answer comes from the industry example → straight to the summary.
  await expect(page.getByRole("heading", { name: /دي الحملة اللي هنجهزهالك/ })).toBeVisible()
  await expect(page.getByText("شركة تسويق").first()).toBeVisible()

  await page.evaluate(() => localStorage.clear())
  await page.goto("/start?q=" + encodeURIComponent("تركيب كاميرات مراقبة"))
  await expect(page.getByRole("heading", { name: "إنت بتبيع إيه؟" })).toBeVisible()
  await page.getByRole("radio", { name: /شركة كاميرات مراقبة/ }).click()
  await next(page)
  // The ?q= text is the offer — the visitor isn't asked to retype it.
  await expect(page.locator("#offer")).toHaveValue("تركيب كاميرات مراقبة")
})

test("preview without a draft goes back to /start; continue requires an account", async ({ page }) => {
  await page.goto("/start/preview")
  await page.waitForURL(/\/start$/)
  await page.goto("/start/continue")
  await page.waitForURL(/\/auth\/signup\?callbackUrl=%2Fstart%2Fcontinue/)
})

test("no horizontal scroll on /start at 320 and 375", async ({ page }) => {
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 812 })
    await page.goto("/start?industry=marketing-agencies")
    await expect(page.getByRole("heading", { name: /دي الحملة اللي هنجهزهالك/ })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    await page.getByRole("button", { name: /شوف شكل النتايج/ }).click()
    await page.waitForURL(/\/start\/preview$/)
    await expect(page.locator("table")).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  }
})
