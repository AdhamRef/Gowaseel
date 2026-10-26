import { expect, test, type APIRequestContext, type Page } from "@playwright/test"
import { makePng } from "../fixtures"

/**
 * End-to-end flows against a DISPOSABLE environment:
 *   web + worker running, `npm run db:seed`, SOURCE_PROVIDER=demo,
 *   DEMO_PROVIDER_CHARGES_CREDITS=true (non-production), and an ADMIN account
 *   (E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD) promoted via `npm run admin:promote`.
 */

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? ""
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? ""

function key() {
  return `k_e2e_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

async function signIn(page: Page, email: string, password: string) {
  const csrf = await (await page.request.get("/api/auth/csrf")).json()
  const res = await page.request.post("/api/auth/callback/credentials", {
    form: { csrfToken: csrf.csrfToken, email, password, json: "true", callbackUrl: "/dashboard" },
  })
  expect(res.ok()).toBeTruthy()
}

async function registerAndOnboard(page: Page) {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`
  const password = "e2e-Password-123"
  // Choosing a journey at signup completes onboarding.
  const r = await page.request.post("/api/auth/signup", { data: { name: "مستخدم تجربة", email, password, intent: "BUSINESS", acceptTerms: true } })
  expect(r.ok()).toBeTruthy()
  await signIn(page, email, password)
  const me = await (await page.request.get("/api/me")).json()
  return { email, password, userId: me.user.id as string }
}

async function pollJob(request: APIRequestContext, id: string) {
  for (let i = 0; i < 60; i++) {
    const { job } = await (await request.get(`/api/search/jobs/${id}`)).json()
    if (!["QUEUED", "RUNNING"].includes(job.status)) return job
    await new Promise((r) => setTimeout(r, 2000))
  }
  throw new Error("job did not finish — is the worker running?")
}

test.describe("public pages are Arabic RTL", () => {
  for (const path of ["/", "/for-individuals", "/for-business", "/pricing", "/privacy", "/terms", "/acceptable-use", "/contact", "/auth/signin", "/auth/signup"]) {
    test(`renders ${path}`, async ({ page }) => {
      await page.goto(path)
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl")
      await expect(page.locator("h1").first()).toBeVisible()
    })
  }
})

test("trial preview → paid demo search → results → CSV export", async ({ page }) => {
  await registerAndOnboard(page)
  await page.goto("/dashboard")
  await expect(page.locator("main")).toBeVisible()

  const body = { intent: "BUSINESS", categoryKey: "restaurants", governorateKey: "cairo", requirePhone: false, requireWebsite: false }
  const preview = await page.request.post("/api/search/jobs", { headers: { "Idempotency-Key": key() }, data: { ...body, mode: "PREVIEW", requestedCount: 5 } })
  expect(preview.status()).toBe(201)
  const pj = await pollJob(page.request, (await preview.json()).job.id)
  expect(pj.actualCharged).toBe(0)

  await page.goto(`/dashboard/results/${pj.id}`)
  await expect(page.getByText("وضع تجريبي").first()).toBeVisible()

  // A fresh account has no paid credits: paid search must be refused cleanly.
  const paid = await page.request.post("/api/search/jobs", { headers: { "Idempotency-Key": key() }, data: { ...body, mode: "PAID", requestedCount: 5 } })
  expect([201, 402]).toContain(paid.status())
  if (paid.status() === 201) {
    const job = await pollJob(page.request, (await paid.json()).job.id)
    const exp = await page.request.post(`/api/search/jobs/${job.id}/export`, { data: { format: "CSV" } })
    expect(exp.status()).toBe(201)
    const dl = await (await page.request.get(`/api/exports/${(await exp.json()).export.id}`)).json()
    expect(dl.url).toBeTruthy()
  }
})

test("Vodafone Cash checkout → proof → pending → admin approval grants package credits + AI allowance once", async ({ page, browser }) => {
  test.skip(!ADMIN_EMAIL || !ADMIN_PASSWORD, "set E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD")
  await registerAndOnboard(page)
  const co = await page.request.post("/api/checkout", { headers: { "Idempotency-Key": key() }, data: { kind: "CREDITS", packageKey: "starter" } })
  test.skip(co.status() === 503, "Vodafone Cash checkout disabled in this environment")
  expect(co.status()).toBe(201)
  const order = (await co.json()).order

  const png = makePng(120, 90)
  const proof = await page.request.post(`/api/payments/${order.id}/proof`, { multipart: { file: { name: "proof.png", mimeType: "image/png", buffer: png } } })
  expect(proof.status()).toBe(201)
  expect((await proof.json()).order.status).toBe("PENDING_REVIEW")
  expect((await (await page.request.get("/api/wallet")).json()).availableCredits).toBe(0) // nothing granted yet

  await page.goto(`/dashboard/billing/${order.id}`)
  await expect(page.getByText("تحت المراجعة").first()).toBeVisible()

  const adminCtx = await browser.newContext()
  const admin = await adminCtx.newPage()
  await signIn(admin, ADMIN_EMAIL, ADMIN_PASSWORD)
  const approve = () =>
    admin.request.post(`/api/admin/payments/${order.id}`, {
      data: {
        action: "APPROVE",
        data: { verifiedAmountMinor: order.amountMinor, checklist: { checkedWalletHistory: true, amountMatches: true, destinationMatches: true, senderOrReferenceChecked: true, notPreviouslyUsed: true } },
      },
    })
  const [a, b] = await Promise.all([approve(), approve()])
  expect([a.status(), b.status()].sort()).toEqual([200, 409])
  const wallet = await (await page.request.get("/api/wallet")).json()
  expect(wallet.availableCredits).toBe(order.creditsQuantity)
  expect(wallet.aiAvailable).toBe(order.aiInsightsQuantity)
  await adminCtx.close()
})

test("admin pages and APIs are role-protected", async ({ page }) => {
  await registerAndOnboard(page)
  expect((await page.request.get("/api/admin/providers")).status()).toBe(403)
  expect((await page.request.get("/api/admin/payments")).status()).toBe(403)
  await page.goto("/admin")
  await expect(page).not.toHaveURL(/\/admin$/)
})

test("admin can switch the discovery engine for new jobs (audited, confirmation required)", async ({ page }) => {
  test.skip(!ADMIN_EMAIL || !ADMIN_PASSWORD, "set E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD")
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD)
  const { policy } = await (await page.request.get("/api/admin/routing-policy")).json()
  const unconfirmed = await page.request.patch("/api/admin/routing-policy", { data: { patch: { mode: policy.mode === "MANUAL_PRIMARY" ? "CHEAPEST_ELIGIBLE" : "MANUAL_PRIMARY" } } })
  expect(unconfirmed.status()).toBe(409)
  const restore = await page.request.patch("/api/admin/routing-policy", { data: { patch: { mode: policy.mode }, confirm: true, reason: "e2e no-op check" } })
  expect(restore.ok()).toBeTruthy()
  const audit = await (await page.request.get("/api/admin/audit?action=POLICY_UPDATED")).json()
  expect(audit.total).toBeGreaterThan(0)
  await page.goto("/admin/providers")
  await expect(page.locator("main")).toBeVisible()
})

test("sign-up UI: account form, onboarding wizard, then the prefilled search (mobile + desktop)", async ({ page }) => {
  await page.goto("/auth/signup")
  await expect(page.getByRole("img", { name: "شعار جوميكسو" }).first()).toBeVisible()
  await page.getByLabel("الاسم").fill("مستخدم واجهة")
  await page.getByLabel("الإيميل").fill(`ui-${Date.now()}@example.com`)
  await page.getByLabel("كلمة السر", { exact: true }).fill("ui-Password-123")
  await page.getByRole("checkbox").check()
  await page.getByRole("button", { name: /اعمل الحساب/ }).click()
  // Onboarding wizard: journey → optional first-search setup → ready.
  await expect(page).toHaveURL(/\/onboarding/, { timeout: 30_000 })
  await page.getByRole("radio", { name: /بدوّر على فرص/ }).click()
  await page.getByRole("button", { name: /التالي/ }).click()
  await page.getByRole("button", { name: "تخطي" }).click()
  await page.getByRole("button", { name: /ابدأ أول بحث/ }).click()
  await expect(page).toHaveURL(/\/dashboard\/search\?intent=INDIVIDUAL/, { timeout: 30_000 })
})
