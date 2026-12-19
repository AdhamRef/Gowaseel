import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs"
import path from "path"
import { devices, expect, test, type Browser, type BrowserContextOptions } from "@playwright/test"
import { makePng } from "../fixtures"

/**
 * Visual + functional QA walk-through (isolated stack only — see scripts/e2e-env.ts):
 * homepage → /start (5 screens) → preview → signup → builder → package → order → proof →
 * admin approval → campaign → results → dashboard and every customer page, on desktop and
 * mobile. Saves a screenshot per screen and a report of console errors, failed requests,
 * horizontal overflow, broken images and tap targets to QA_SHOTS_DIR (default test-results/qa).
 *   npm run e2e:build && E2E_MODE=start npm run e2e:env   then   playwright test visual-qa.spec.ts
 */
const READY = path.resolve(process.env.E2E_READY_FILE || ".e2e-env.json")
const env = existsSync(READY) ? (JSON.parse(readFileSync(READY, "utf8")) as { url: string; admin: { email: string; password: string } }) : null
const OUT = path.resolve(process.env.QA_SHOTS_DIR || "test-results/qa")

test.skip(!env, "needs the isolated E2E stack (npm run e2e:env)")
test.describe.configure({ mode: "serial" })

type Issue = { step: string; kind: string; detail: string }

const PROFILES: { name: string; options: BrowserContextOptions }[] = [
  { name: "desktop", options: { viewport: { width: 1440, height: 900 } } },
  { name: "mobile", options: { ...devices["iPhone 13"], defaultBrowserType: undefined } as BrowserContextOptions },
]

async function adminApprove(browser: Browser, orderId: string, amount: string) {
  const ctx = await browser.newContext({ baseURL: env!.url, viewport: { width: 1440, height: 900 } })
  const admin = await ctx.newPage()
  await admin.goto("/auth/signin")
  const banner = admin.getByRole("region", { name: /الكوكيز/ })
  if (await banner.isVisible().catch(() => false)) await banner.getByRole("button", { name: "موافق على الكل" }).click()
  await admin.getByLabel("الإيميل").fill(env!.admin.email)
  await admin.getByLabel("كلمة السر", { exact: true }).fill(env!.admin.password)
  await admin.getByRole("button", { name: "دخول", exact: true }).click()
  await admin.waitForURL(/\/(admin|dashboard)/)
  await admin.goto(`/admin/payments/${orderId}`)
  await admin.getByRole("button", { name: /موافقة بعد التحقق/ }).click()
  const dialog = admin.getByRole("dialog")
  for (const box of await dialog.getByRole("checkbox").all()) await box.check()
  await dialog.getByRole("textbox", { name: /المبلغ اللي وصل فعلًا/ }).fill(amount)
  await dialog.getByRole("button", { name: "متابعة للتأكيد" }).click()
  await admin.getByRole("button", { name: "أيوه، وافق وفعّل الطلب" }).click()
  await expect(admin.getByText(/اتفعّل/).first()).toBeVisible({ timeout: 60_000 })
  await ctx.close()
}

for (const profile of PROFILES) {
  test(`QA walk-through · ${profile.name}`, async ({ browser }) => {
    test.setTimeout(20 * 60_000)
    const dir = path.join(OUT, profile.name)
    mkdirSync(dir, { recursive: true })
    const issues: Issue[] = []
    const shots: string[] = []
    let step = "start"
    let n = 0

    const ctx = await browser.newContext({ ...profile.options, baseURL: env!.url, locale: "ar-EG" })
    const page = await ctx.newPage()
    page.on("console", (m) => {
      if (m.type() === "error") issues.push({ step, kind: "console", detail: m.text().slice(0, 300) })
    })
    page.on("pageerror", (e) => issues.push({ step, kind: "pageerror", detail: String(e).slice(0, 300) }))
    page.on("response", (r) => {
      const u = new URL(r.url())
      if (r.status() >= 400 && u.origin === new URL(env!.url).origin) issues.push({ step, kind: `http ${r.status()}`, detail: `${r.request().method()} ${u.pathname}` })
    })
    page.on("requestfailed", (r) => {
      const err = r.failure()?.errorText ?? ""
      if (!/ERR_ABORTED/.test(err)) issues.push({ step, kind: "requestfailed", detail: `${r.url()} ${err}` })
    })

    /** Screenshot + layout checks for the current screen. */
    const shot = async (name: string, opts: { fold?: boolean } = {}) => {
      step = name
      await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {})
      await page.waitForTimeout(400)
      const checks = await page.evaluate(() => {
        const de = document.documentElement
        const overflow = de.scrollWidth - de.clientWidth
        const wide: string[] = []
        if (overflow > 0) {
          for (const el of Array.from(document.body.querySelectorAll<HTMLElement>("*"))) {
            const r = el.getBoundingClientRect()
            if (r.width > 0 && (r.right > de.clientWidth + 1 || r.left < -1) && getComputedStyle(el).position !== "fixed") {
              let p = el.parentElement
              let clipped = false
              while (p) {
                const o = getComputedStyle(p).overflowX
                if (o === "hidden" || o === "auto" || o === "scroll" || o === "clip") { clipped = true; break }
                p = p.parentElement
              }
              if (!clipped) wide.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} (${Math.round(r.left)}→${Math.round(r.right)})`)
            }
            if (wide.length >= 5) break
          }
        }
        const broken = Array.from(document.images).filter((i) => i.complete && i.naturalWidth === 0 && i.src).map((i) => i.src)
        const small: string[] = []
        if (window.innerWidth < 500) {
          for (const el of Array.from(document.querySelectorAll<HTMLElement>("a[href], button, [role=button], input, select, [role=radio], [role=checkbox]"))) {
            const r = el.getBoundingClientRect()
            const s = getComputedStyle(el)
            if (r.width === 0 || s.visibility === "hidden" || el.closest("[aria-hidden=true]")) continue
            if (el.closest("p, li") && el.tagName === "A" && r.height >= 16) continue // inline text links
            if (r.height < 24 || r.width < 24) small.push(`${el.tagName.toLowerCase()} "${(el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`)
            if (small.length >= 8) break
          }
        }
        return { overflow, wide, broken, small, dir: de.dir, lang: de.lang, title: document.title }
      })
      if (checks.overflow > 0) issues.push({ step, kind: "horizontal-overflow", detail: `${checks.overflow}px · ${checks.wide.join(" | ")}` })
      for (const b of checks.broken) issues.push({ step, kind: "broken-image", detail: b })
      for (const s of checks.small) issues.push({ step, kind: "small-tap-target", detail: s })
      if (checks.dir !== "rtl" || checks.lang !== "ar") issues.push({ step, kind: "rtl", detail: `dir=${checks.dir} lang=${checks.lang}` })
      const file = `${String(++n).padStart(2, "0")}-${name}.jpg`
      if (opts.fold) {
        // what a visitor sees before scrolling
        await page.screenshot({ path: path.join(dir, file.replace(".jpg", "-fold.jpg")), type: "jpeg", quality: 70 })
        shots.push(file.replace(".jpg", "-fold.jpg"))
      }
      // below-the-fold sections use content-visibility:auto, which a full-page capture never paints
      const cv = await page.addStyleTag({ content: ".gw-cv{content-visibility:visible!important}" })
      await page.waitForTimeout(300)
      await page.screenshot({ path: path.join(dir, file), fullPage: true, type: "jpeg", quality: 60 })
      await cv.evaluate((el) => (el as Element).remove())
      shots.push(file)
    }

    try {
      // ── Marketing ────────────────────────────────────────────────────────
      await page.goto("/")
      await shot("home-consent-banner", { fold: true })
      await page.getByRole("button", { name: "موافق على الكل" }).click()
      await shot("home", { fold: true })
      if (profile.name === "mobile") {
        await page.getByRole("button", { name: "افتح القائمة" }).click()
        await shot("home-mobile-menu")
        await page.keyboard.press("Escape")
        await page.goto("/")
      }
      await page.goto("/for/marketing-agencies")
      await shot("landing-marketing-agencies", { fold: true })
      await page.goto("/pricing")
      await shot("pricing", { fold: true })
      await page.goto("/for-individuals")
      await shot("for-individuals")
      await page.goto("/contact")
      await shot("contact")

      // ── Public builder (5 screens) ──────────────────────────────────────
      const next = () => page.getByRole("button", { name: /كمّل للخطوة اللي بعدها/ }).click()
      await page.goto("/start")
      await shot("start-1-seller")
      await page.getByRole("radio", { name: /شركة تسويق/ }).click()
      await next()
      await expect(page.locator("#offer")).toBeVisible()
      await page.locator("#offer").fill("إدارة صفحات السوشيال ميديا للمطاعم")
      await shot("start-2-offer")
      await next()
      await expect(page.getByRole("heading", { name: /مين العملاء/ })).toBeVisible()
      await page.getByRole("radio", { name: /مطاعم/ }).first().click()
      await shot("start-3-target")
      await next()
      await expect(page.getByRole("heading", { name: /أنهي منطقة/ })).toBeVisible()
      await page.locator("#gov").selectOption("giza")
      await shot("start-4-area")
      await next()
      await expect(page.getByRole("heading", { name: /دي الحملة اللي هنجهزهالك/ })).toBeVisible()
      await shot("start-5-summary")
      await page.getByRole("button", { name: /شوف شكل النتايج/ }).click()
      await page.waitForURL(/\/start\/preview$/)
      await expect(page.getByText("مثال توضيحي — مش نتايج حقيقية").first()).toBeVisible()
      await page.getByRole("radio", { name: "25" }).click()
      await shot("preview")

      // ── Registration ────────────────────────────────────────────────────
      await page.getByRole("button", { name: /كمّل حملتك وشوف النتايج/ }).click()
      await page.waitForURL(/\/auth\/signup/)
      await shot("signup")
      await page.getByRole("checkbox").first().check()
      await page.getByLabel("الاسم").fill(`وكالة QA ${profile.name}`)
      await page.getByLabel("الإيميل").fill(`qa-${profile.name}-${Date.now()}@e2e.local`)
      await page.getByLabel("كلمة السر", { exact: true }).fill("qa-password-123")
      await page.getByRole("button", { name: "اعمل الحساب وكمّل" }).click()
      await page.waitForURL(/\/dashboard\/campaigns\/new\?.*from=start/, { timeout: 120_000 })
      await expect(page.getByRole("heading", { name: "حملتك جاهزة" })).toBeVisible({ timeout: 60_000 })
      await shot("builder-after-signup")

      // ── Package selection (shortfall) → order → proof ───────────────────
      await page.getByRole("button", { name: /AI Prospecting/ }).first().click()
      await page.getByLabel("عدد مخصص").fill("25")
      await expect(page.getByText(/رصيدك الحالي مش كافي للعدد ده/)).toBeVisible({ timeout: 60_000 })
      await shot("builder-count-insufficient")
      await page.getByRole("button", { name: /التالي/ }).click()
      const panel = page.locator('section[aria-labelledby="shortfall-title"]')
      await expect(panel).toBeVisible()
      await shot("builder-review-shortfall")
      await panel.getByRole("button", { name: /اشتري الباقة وكمّل/ }).click()
      await page.waitForURL(/\/dashboard\/billing\/[a-f0-9]{24}$/)
      const orderId = page.url().split("/").pop()!
      await expect(page.getByText("فاضل خطوة وتبدأ حملتك.")).toBeVisible()
      await shot("order-awaiting-transfer")
      await page.locator("#proof-file").setInputFiles({ name: "transfer.png", mimeType: "image/png", buffer: makePng(80, 80, 3) })
      await page.getByRole("button", { name: "ابعت إثبات التحويل" }).click()
      await expect(page.getByText(/وصلنا طلب تأكيد الدفع/)).toBeVisible({ timeout: 60_000 })
      await shot("order-proof-submitted")
      await page.goto("/dashboard")
      await expect(page.getByRole("heading", { name: "بنراجع تحويلك" })).toBeVisible()
      await shot("dashboard-pending-payment")
      if (profile.name === "mobile") {
        await page.getByRole("button", { name: "افتح القائمة" }).click()
        await shot("dashboard-mobile-menu")
        await page.getByRole("button", { name: "اقفل القائمة" }).click()
      }

      // ── Approval (admin, no real payment) → campaign ────────────────────
      step = "admin-approval"
      await adminApprove(browser, orderId, "299")
      await page.goto(`/dashboard/billing/${orderId}`)
      await shot("order-approved")
      await page.goto("/dashboard")
      await expect(page.getByRole("heading", { name: /باقتك اتفعلت/ })).toBeVisible()
      await shot("dashboard-resume")
      await page.getByRole("link", { name: /كمّل حملتك/ }).first().click()
      await page.waitForURL(/from=order/)
      await expect(page.getByText("كله جاهز — ابدأ")).toBeVisible()
      await shot("builder-resumed-review")
      await page.getByRole("button", { name: /ابدأ الحملة/ }).click()
      await page.waitForURL(/\/dashboard\/results\/[a-f0-9]{24}$/)
      await shot("results-running")
      await expect(page.getByText("إزاي تستفيد من النتايج")).toBeVisible({ timeout: 180_000 })
      await page.waitForTimeout(6000)
      await shot("results-done")
      await page.locator("table tbody tr").first().click()
      await expect(page.getByRole("dialog").getByText(/رسالة/).first()).toBeVisible({ timeout: 60_000 })
      await shot("results-company-sheet")
      await page.keyboard.press("Escape")

      // ── Dashboard + every customer page ─────────────────────────────────
      await page.goto("/dashboard")
      await expect(page.getByRole("heading", { name: /جاهزة/ }).first()).toBeVisible()
      await shot("dashboard-completed")
      for (const [p, name] of [
        ["/dashboard/jobs", "campaigns-list"],
        ["/dashboard/prospects", "saved-prospects"],
        ["/dashboard/lists", "lists"],
        ["/dashboard/credits", "credits"],
        ["/dashboard/profile", "profile"],
        ["/dashboard/settings", "settings"],
        ["/dashboard/campaigns/new", "builder-new"],
        ["/pricing", "pricing-signed-in"],
      ] as const) {
        await page.goto(p)
        await shot(name)
      }
    } finally {
      writeFileSync(path.join(dir, "report.json"), JSON.stringify({ profile: profile.name, shots, issues }, null, 2))
      await ctx.close()
    }
  })
}
