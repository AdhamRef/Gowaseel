import { existsSync, readFileSync } from "fs"
import path from "path"
import { expect, test, type Browser, type Page } from "@playwright/test"
import { makePng } from "../fixtures"

/**
 * Spec §19 — the full acceptance journey of a marketing agency that wants
 * restaurant clients in Giza: Meta-ad landing → campaign builder → preview →
 * signup (no repeated questions) → recommended package → Vodafone Cash order
 * → proof → ADMIN approval → back to the saved campaign → results + opener →
 * export → repeat suggestion → funnel report.
 *
 * Runs ONLY against the isolated environment (`npm run e2e:env`, throwaway
 * in-memory DB, demo data provider, mock AI). It never runs against the dev
 * server, whose database is production.
 */
const READY = path.resolve(process.env.E2E_READY_FILE || ".e2e-env.json")
const env = existsSync(READY) ? (JSON.parse(readFileSync(READY, "utf8")) as { url: string; mode: string; admin: { email: string; password: string } }) : null

test.skip(!env, "isolated E2E environment not running (npm run e2e:env)")
test.use({ baseURL: env?.url, viewport: { width: 1440, height: 900 } })

const CUSTOMER = { name: "وكالة النيل للتسويق", email: `agency-${Date.now()}@e2e.local`, password: "agency-password-123" }

/**
 * `next dev` compiles each route on first use (10–20 s each on a small machine). Warm every
 * page/API the journey touches once, as the admin, so step timeouts measure the app, not the compiler.
 */
test.beforeAll(async ({ browser }) => {
  if (!env || env.mode !== "dev") return
  test.setTimeout(20 * 60_000)
  const ctx = await browser.newContext({ baseURL: env.url })
  const page = await ctx.newPage()
  const none = "000000000000000000000000"
  for (const p of ["/", "/for/marketing-agencies", "/start", "/start/preview", "/auth/signup", "/auth/signin"]) await page.goto(p, { timeout: 300_000 })
  await acceptConsent(page)
  await page.goto("/auth/signin")
  await page.getByLabel("الإيميل").fill(env.admin.email)
  await page.getByLabel("كلمة السر", { exact: true }).fill(env.admin.password)
  await page.getByRole("button", { name: "دخول", exact: true }).click()
  await page.waitForURL(/\/(admin|dashboard)/, { timeout: 300_000 })
  for (const p of ["/dashboard", "/dashboard/campaigns/new", "/dashboard/credits", `/dashboard/billing/${none}`, `/dashboard/results/${none}`, `/admin/payments/${none}`, "/admin/funnel", "/start/continue"]) {
    await page.goto(p, { timeout: 300_000 }).catch(() => {})
  }
  for (const p of ["/api/me", "/api/wallet", "/api/profiles", "/api/notifications", "/api/dashboard/summary", "/api/payments", `/api/payments/${none}`, `/api/search/jobs/${none}`, `/api/search/jobs/${none}/results`, "/api/admin/funnel", `/api/admin/payments/${none}`]) {
    await ctx.request.get(p, { timeout: 300_000 }).catch(() => {})
  }
  for (const p of ["/api/search/estimate", "/api/checkout", "/api/search/jobs", `/api/payments/${none}/proof`, `/api/search/jobs/${none}/export`, "/api/funnel/apply-draft", "/api/events"]) {
    await ctx.request.post(p, { data: {}, timeout: 300_000 }).catch(() => {})
  }
  await ctx.close()
})

async function acceptConsent(page: Page) {
  const banner = page.getByRole("dialog", { name: "الكوكيز اللي بنستخدمها" })
  if (await banner.isVisible().catch(() => false)) await banner.getByRole("button", { name: "موافق على الكل" }).click()
}

type Funnel = { events: Record<string, { actors: number }>; money: { revenueMinor: number; approvedCustomers: number } }
const FUNNEL_STEPS = ["landing_page_view", "campaign_configured", "preview_viewed", "registration_completed", "payment_started", "payment_proof_submitted", "payment_approved"]

/** The admin funnel report (`/api/admin/funnel`) as seen by the seeded admin. */
async function funnelAsAdmin(browser: Browser): Promise<Funnel> {
  const ctx = await browser.newContext({ baseURL: env!.url })
  const admin = await ctx.newPage()
  await admin.goto("/auth/signin")
  await acceptConsent(admin)
  await admin.getByLabel("الإيميل").fill(env!.admin.email)
  await admin.getByLabel("كلمة السر", { exact: true }).fill(env!.admin.password)
  await admin.getByRole("button", { name: "دخول", exact: true }).click()
  await admin.waitForURL(/\/(admin|dashboard)/, { timeout: 120_000 })
  const r = (await (await admin.request.get("/api/admin/funnel")).json()) as Funnel
  await ctx.close()
  return r
}

test("§19 journey: marketing agency → restaurants in Giza → paid campaign → results → repeat", async ({ page, browser }) => {
  test.setTimeout(25 * 60_000)
  let orderId = ""
  // The stack can be reused across runs, so the funnel is checked as a difference from here.
  const before = await funnelAsAdmin(browser)

  await test.step("1–2 · Meta-ad landing page explains the value for agencies", async () => {
    await page.goto("/for/marketing-agencies?utm_source=facebook&utm_medium=paid&utm_campaign=agencies-giza")
    await acceptConsent(page)
    await expect(page.locator("#hero-title")).toBeVisible()
    await expect(page.getByText("شركة تسويق").first()).toBeVisible()
    await expect.poll(async () => (await page.context().cookies()).find((c) => c.name === "gw_attr")?.value ?? "").toContain("facebook")
  })

  await test.step("3–4 · configure restaurants in Giza without an account", async () => {
    const tryBox = page.locator("#try")
    await tryBox.scrollIntoViewIfNeeded()
    await tryBox.getByRole("button", { name: /شوف حملتك/ }).click()
    const card = tryBox.locator("article", { hasText: "مثال توضيحي — مش نتايج حقيقية" })
    await expect(card).toBeVisible()
    await expect(card).toContainText("مطاعم")
    await card.getByRole("button", { name: /كمّل حملتك وشوف النتايج/ }).click()
    await page.waitForURL(/\/start\/preview$/)
  })

  await test.step("5–6 · meaningful preview + plain vs AI difference + campaign size", async () => {
    await expect(page.getByText("مثال توضيحي — مش نتايج حقيقية").first()).toBeVisible()
    await expect(page.getByText(/مطاعم في الجيزة/).first()).toBeVisible()
    await expect(page.getByText("الفرق بين «بيانات فقط» و«AI Prospecting»")).toBeVisible()
    await page.getByRole("radio", { name: "25" }).click()
    await expect(page.getByText(/باقة .* بتغطي/)).toBeVisible()
    await page.getByRole("button", { name: /كمّل حملتك وشوف النتايج/ }).click()
    await page.waitForURL(/\/auth\/signup\?callbackUrl=%2Fstart%2Fcontinue/)
  })

  await test.step("7 · register without losing progress (no repeated questions)", async () => {
    await expect(page.getByText("بعد ما تعمل حسابك هنكمّل حملة: مطاعم في الجيزة")).toBeVisible()
    await page.getByRole("checkbox").first().check()
    await page.getByLabel("الاسم").fill(CUSTOMER.name)
    await page.getByLabel("الإيميل").fill(CUSTOMER.email)
    await page.getByLabel("كلمة السر", { exact: true }).fill(CUSTOMER.password)
    await page.getByRole("button", { name: "اعمل الحساب وكمّل" }).click()
    await page.waitForURL(/\/dashboard\/campaigns\/new\?.*from=start/, { timeout: 180_000 })
    await expect(page.getByRole("heading", { name: "حملتك جاهزة" })).toBeVisible({ timeout: 120_000 })
    await expect(page.getByText("عايز كام شركة، وإزاي؟")).toBeVisible()
    await expect(page.getByText("إنت بتبيع إيه؟")).toHaveCount(0)
    await expect(page.getByText("مين الشركات اللي تحب تشتغل معاها؟")).toHaveCount(0)
  })

  await test.step("8–9 · AI campaign of 25 → exact shortfall → recommended package", async () => {
    await page.getByRole("button", { name: /AI Prospecting/ }).first().click()
    await page.getByLabel("عدد مخصص").fill("25")
    await expect(page.getByText(/رصيدك الحالي مش كافي للعدد ده/)).toBeVisible({ timeout: 180_000 })
    await page.getByRole("button", { name: /التالي/ }).click()
    const panel = page.locator('section[aria-labelledby="shortfall-title"]')
    await expect(panel).toBeVisible({ timeout: 60_000 })
    await expect(panel).toContainText("ناقصك للحملة دي")
    await expect(panel).toContainText("Starter")
    await panel.getByRole("button", { name: /اشتري الباقة وكمّل/ }).click()
    await page.waitForURL(/\/dashboard\/billing\/[a-f0-9]{24}$/, { timeout: 120_000 })
    orderId = page.url().split("/").pop()!
  })

  await test.step("10 · exact amount + Vodafone Cash number + proof upload (pending, not confirmed)", async () => {
    await expect(page.getByText("فاضل خطوة وتبدأ حملتك.")).toBeVisible({ timeout: 120_000 })
    await expect(page.getByText(/الطلب ده لحملة: مطاعم في الجيزة/).first()).toBeVisible()
    await expect(page.getByText("01000000000").first()).toBeVisible()
    await expect(page.getByText(/٢٩٩/).first()).toBeVisible()
    await page.locator("#proof-file").setInputFiles({ name: "transfer.png", mimeType: "image/png", buffer: makePng(80, 80, 7) })
    await page.getByRole("button", { name: "ابعت إثبات التحويل" }).click()
    await expect(page.getByText(/وصلنا طلب تأكيد الدفع/)).toBeVisible({ timeout: 60_000 })
    await expect(page.getByText(/اتفعّل|اتفعلت/)).toHaveCount(0)
  })

  await test.step("11 · payment status is visible from the dashboard", async () => {
    await page.goto("/dashboard")
    await expect(page.getByRole("heading", { name: "بنراجع تحويلك" })).toBeVisible({ timeout: 120_000 })
  })

  await test.step("admin verifies the transfer and approves (the only place a purchase happens)", async () => {
    const ctx = await browser.newContext({ baseURL: env!.url, viewport: { width: 1440, height: 900 } })
    const admin = await ctx.newPage()
    await admin.goto("/auth/signin")
    await acceptConsent(admin)
    await admin.getByLabel("الإيميل").fill(env!.admin.email)
    await admin.getByLabel("كلمة السر", { exact: true }).fill(env!.admin.password)
    await admin.getByRole("button", { name: "دخول", exact: true }).click()
    await admin.waitForURL(/\/(admin|dashboard)/, { timeout: 120_000 })
    await admin.goto(`/admin/payments/${orderId}`)
    await admin.getByRole("button", { name: /موافقة بعد التحقق/ }).click({ timeout: 120_000 })
    const dialog = admin.getByRole("dialog")
    for (const box of await dialog.getByRole("checkbox").all()) await box.check()
    await dialog.getByRole("textbox", { name: /المبلغ اللي وصل فعلًا/ }).fill("299")
    await dialog.getByRole("button", { name: "متابعة للتأكيد" }).click()
    await admin.getByRole("button", { name: "أيوه، وافق وفعّل الطلب" }).click()
    await expect(admin.getByText(/اتفعّل/).first()).toBeVisible({ timeout: 60_000 })
    await ctx.close()
  })

  await test.step("12 · one click from the dashboard back to the saved campaign", async () => {
    await page.goto("/dashboard")
    await expect(page.getByRole("heading", { name: "باقتك اتفعلت — كمّل حملة مطاعم في الجيزة" })).toBeVisible({ timeout: 120_000 })
    await page.getByRole("link", { name: /كمّل حملتك/ }).first().click()
    await page.waitForURL(/\/dashboard\/campaigns\/new\?.*from=order/)
    await expect(page.getByRole("heading", { name: "كمّل حملتك" })).toBeVisible({ timeout: 120_000 })
    await expect(page.getByText("كله جاهز — ابدأ")).toBeVisible()
    await page.getByRole("button", { name: /ابدأ الحملة/ }).click({ timeout: 120_000 })
    await page.waitForURL(/\/dashboard\/results\/[a-f0-9]{24}$/, { timeout: 120_000 })
  })

  await test.step("13–14 · useful results, opener and how to use them", async () => {
    await expect(page.getByText("إزاي تستفيد من النتايج")).toBeVisible({ timeout: 300_000 })
    const rows = page.locator("table tbody tr")
    await expect(rows.first()).toBeVisible()
    await rows.first().click()
    const sheet = page.getByRole("dialog")
    await expect(sheet).toBeVisible()
    await expect(sheet.getByText(/رسالة/).first()).toBeVisible({ timeout: 120_000 })
    await page.keyboard.press("Escape")
    await page.getByRole("button", { name: "تصدير" }).click()
    const download = page.waitForEvent("download", { timeout: 120_000 })
    await page.getByRole("menuitem", { name: /CSV/ }).click()
    expect((await download).suggestedFilename()).toMatch(/\.csv$/)
  })

  await test.step("15 · a logical reason to come back: results summary + repeat suggestion", async () => {
    await page.goto("/dashboard")
    await expect(page.getByRole("heading", { name: "حملة مطاعم في الجيزة جاهزة" })).toBeVisible({ timeout: 120_000 })
    await expect(page.getByText("جرّبت مطاعم في الجيزة؟ ممكن تبدأ حملة لنفس الخدمة في القاهرة.")).toBeVisible()
  })

  await test.step("funnel report counts the journey (approved purchase only)", async () => {
    const after = await funnelAsAdmin(browser)
    for (const e of FUNNEL_STEPS) expect(after.events[e].actors - (before.events[e]?.actors ?? 0), e).toBeGreaterThanOrEqual(1)
    // exactly one approved purchase of 299 EGP — a proof upload alone is never revenue
    expect(after.money.revenueMinor - before.money.revenueMinor).toBe(29900)
    expect(after.money.approvedCustomers - before.money.approvedCustomers).toBe(1)
  })
})
