import { expect, test, type Page } from "@playwright/test"

/**
 * Phase 4 (signup continuity + pricing) acceptance checks. Public pages only —
 * nothing is submitted, no accounts or orders are created.
 */
interface Pkg {
  key: string
  name: string
  priceMinor: number
  credits: number
}

const egp = (minor: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(minor / 100)

async function seedDraft(page: Page, count: number | null) {
  // A page that never touches the draft (/start would overwrite it while hydrating).
  await page.goto("/privacy")
  await page.evaluate((c) => {
    localStorage.setItem(
      "gw:campaign-draft",
      JSON.stringify({ v: 1, industry: "marketing-agencies", seller: "شركة تسويق", offer: "إدارة صفحات السوشيال ميديا", businessName: null, categoryKey: "restaurants", keywords: null, governorateKey: "giza", cityKey: null, count: c, step: 4, source: "start", updatedAt: new Date().toISOString() }),
    )
  }, count)
}

test("pricing shows the admin-configured packages exactly, without invented badges", async ({ page, request }) => {
  const { packages } = (await (await request.get("/api/packages")).json()) as { packages: Pkg[] }
  await page.goto("/privacy")
  await page.evaluate(() => localStorage.clear())
  await page.goto("/pricing")
  const cards = page.locator("#packages article")
  await expect(cards).toHaveCount(packages.length)
  for (const p of packages) {
    const card = page.locator("#packages article", { has: page.getByRole("heading", { name: p.name, exact: true }) })
    await expect(card).toContainText(egp(p.priceMinor))
    await expect(card).toContainText("دفعة واحدة")
  }
  await expect(page.getByText(/الأكثر اختيار|الأوفر/)).toHaveCount(0)
  await expect(page.getByText("مناسبة لحملتك")).toHaveCount(0)
  // Policies and verification are stated; no approval time is promised.
  await expect(page.getByText("ليه المراجعة يدوية؟")).toBeVisible()
  await expect(page.locator("main")).not.toContainText(/خلال \d|فوري /)
  // Visitors configure the campaign first.
  await expect(cards.first().getByRole("link")).toHaveAttribute("href", "/start?package=basic")
})

test("a saved campaign gets a package recommendation based on its size", async ({ page, request }) => {
  const { packages, creditsPerRecord, aiAvailable } = (await (await request.get("/api/packages")).json()) as { packages: (Pkg & { aiInsights: number })[]; creditsPerRecord: number; aiAvailable: boolean }
  await seedDraft(page, 50)
  await page.goto("/pricing")
  await expect(page.getByText(/حملتك: مطاعم في الجيزة — 50 عميل/)).toBeVisible()
  // Public pages only count AI allowances while AI can actually run.
  const sellsAi = aiAvailable && packages.some((p) => p.aiInsights > 0)
  const covering = packages
    .filter((p) => p.credits >= 50 * creditsPerRecord && (!sellsAi || p.aiInsights >= 50))
    .sort((a, b) => a.priceMinor - b.priceMinor || a.credits - b.credits)[0]
  if (covering) {
    await expect(page.getByText("مناسبة لحملتك")).toHaveCount(1)
    await expect(page.locator("#packages article", { hasText: "مناسبة لحملتك" })).toContainText(covering.name)
  } else {
    await expect(page.getByText(/مفيش باقة واحدة بتغطي/)).toBeVisible()
  }
  // ?count= overrides the draft size.
  await page.goto("/pricing?count=25")
  await expect(page.getByText(/25 عميل/).first()).toBeVisible()
})

test("pricing has no horizontal scroll at 320/375/1440", async ({ page }) => {
  for (const width of [320, 375, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/pricing")
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `at ${width}`).toBeLessThanOrEqual(0)
  }
})

test("signup continues the saved campaign and one consent covers email and Google", async ({ page }) => {
  await seedDraft(page, 100)
  await page.goto("/auth/signup?callbackUrl=%2Fstart%2Fcontinue")
  await expect(page.getByRole("heading", { name: "اعمل حسابك وكمّل حملتك" })).toBeVisible()
  await expect(page.getByText("بعد ما تعمل حسابك هنكمّل حملة: مطاعم في الجيزة")).toBeVisible()
  await expect(page.getByText("اللي بتبيعه: إدارة صفحات السوشيال ميديا")).toBeVisible()
  await expect(page.getByRole("button", { name: "اعمل الحساب وكمّل" })).toBeVisible()

  const google = page.getByRole("button", { name: "التسجيل بحساب جوجل" })
  if (await google.count()) {
    await google.click()
    await expect(page.getByText("علّم على الموافقة على الشروط وسياسة الخصوصية الأول.")).toBeVisible()
    expect(new URL(page.url()).pathname).toBe("/auth/signup")
  }
  // Empty submit asks for the missing fields (nothing is sent).
  await page.getByRole("button", { name: "اعمل الحساب وكمّل" }).click()
  await expect(page.getByText("اكتب اسمك (حرفين على الأقل).")).toBeVisible()
  expect(new URL(page.url()).pathname).toBe("/auth/signup")

  // Without a draft: plain signup.
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.getByRole("heading", { name: "اعمل حسابك", exact: true })).toBeVisible()
  await expect(page.getByText(/هنكمّل حملة/)).toHaveCount(0)
})

test("homepage pricing has no popularity badge", async ({ page }) => {
  await page.goto("/privacy")
  await page.evaluate(() => localStorage.clear())
  await page.goto("/#pricing")
  await expect(page.locator("#pricing")).not.toContainText(/الأكثر اختيار/)
  await expect(page.locator("#pricing article").first()).toBeVisible()
})
