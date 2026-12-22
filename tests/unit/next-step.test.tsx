import { describe, expect, it } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { NextStepCard } from "@/components/dashboard-app/next-step"
import type { DashboardState, StateCampaign } from "@/server/dashboard/state"

/**
 * Component tests with fixture summaries (Phase 5 acceptance): each dashboard
 * state renders its specified primary action — and only `insufficient`
 * mentions packages.
 */
const campaign: StateCampaign = {
  id: "j1", label: "مطاعم في الجيزة", status: "COMPLETED", mode: "PAID", ai: true, requestedCount: 50, fulfilledCount: 42, duplicateCount: 3,
  aiStatus: "COMPLETED", createdAt: new Date(), finishedAt: new Date(), repeatHref: "/dashboard/campaigns/new?category=restaurants&gov=giza",
}
const render = (state: DashboardState, wallet = { available: 10, ai: 5 }) =>
  renderToStaticMarkup(<NextStepCard state={state} wallet={wallet} newCampaignForm={<form data-testid="prompt" />} />)
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")
const links = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"))

const FIXTURES: { state: DashboardState; title: RegExp; cta: RegExp; href?: RegExp }[] = [
  { state: { kind: "newUser", trialRemaining: 10, href: "/dashboard/campaigns/new" }, title: /يلا نجيب أول قايمة عملاء ليك/, cta: /جهّز أول حملة/, href: /^\/dashboard\/campaigns\/new$/ },
  { state: { kind: "pendingPayment", order: { id: "o1", reference: "GW-ABC", status: "PENDING_REVIEW" } }, title: /بنراجع تحويلك/, cta: /تابع حالة الطلب/, href: /^\/dashboard\/billing\/o1$/ },
  { state: { kind: "creditsReady", companies: 120, withAi: 40 }, title: /رصيدك جاهز/, cta: /120/ },
  { state: { kind: "completed", campaign, stats: { delivered: 42, withPhone: 30, saved: 0, aiReady: 40 } }, title: /قايمة مطاعم في الجيزة جاهزة/, cta: /افتح القايمة/, href: /^\/dashboard\/results\/j1$/ },
  {
    state: { kind: "insufficient", campaign, need: { leads: 50, ai: 50, research: 0 }, gap: { leads: 40, ai: 45, research: 0 }, recommended: { key: "starter", name: "Starter", priceMinor: 29900 } },
    title: /رصيدك مش مكفّي/,
    cta: /شوف الباقة المناسبة/,
    href: /^\/dashboard\/credits\?leads=40&ai=45&research=0&returnTo=/,
  },
  { state: { kind: "running", campaign: { ...campaign, status: "RUNNING" }, stage: "collecting" }, title: /حملة مطاعم في الجيزة شغالة/, cta: /افتح الحملة/, href: /^\/dashboard\/results\/j1$/ },
  { state: { kind: "resume", label: "مطاعم في الجيزة", path: "/dashboard/campaigns/new?step=review" }, title: /باقتك اتفعلت — كمّل حملة مطاعم في الجيزة/, cta: /كمّل حملتك/, href: /step=review/ },
]

describe("NextStepCard", () => {
  for (const f of FIXTURES) {
    it(`${f.state.kind}: title + primary action`, () => {
      const html = render(f.state)
      expect(text(html)).toMatch(f.title)
      expect(text(html)).toMatch(f.cta)
      if (f.href) expect(links(html).some((h) => f.href!.test(h)), links(html).join(" | ")).toBe(true)
    })
  }

  it("creditsReady embeds the new-campaign prompt as its action", () => {
    expect(render({ kind: "creditsReady", companies: 5, withAi: 0 })).toContain('data-testid="prompt"')
  })

  it("only the insufficient state talks about packages", () => {
    for (const f of FIXTURES) {
      const t = text(render(f.state))
      if (f.state.kind === "insufficient") expect(t).toMatch(/باقة|الباقة/)
      else if (f.state.kind !== "resume") expect(t, f.state.kind).not.toMatch(/باقة|اشحن|اشتري/)
    }
  })

  it("running shows real counts and stages, not a percentage", () => {
    const t = text(render({ kind: "running", campaign: { ...campaign, status: "RUNNING", fulfilledCount: 12 }, stage: "collecting" }))
    expect(t).toContain("وصلك 12 عميل من 50")
    expect(t).toContain("جمع العملاء")
    expect(t).not.toMatch(/%|٪/)
  })

  it("insufficient keeps the campaign so payment returns to it", () => {
    const html = render(FIXTURES[4].state)
    const href = links(html).find((h) => h.startsWith("/dashboard/credits"))!
    const qs = new URL(href, "http://x").searchParams
    expect(qs.get("campaign")).toBe("مطاعم في الجيزة")
    expect(qs.get("returnTo")).toBe(campaign.repeatHref)
  })
})

describe("NextStepCard — planReady (saved plan, unpaid)", () => {
  const plan = {
    id: "p1", status: "READY" as const, label: "مطاعم · الجيزة", types: ["مطاعم"], area: "الجيزة",
    categoryKeys: ["restaurants"], governorateKey: "giza", cityKey: null, packageKey: "growth", packageName: "النمو", priceMinor: 79900,
  }
  it("no open order → «كمّل الدفع» to checkout prefilled with plan + package", () => {
    const html = render({ kind: "planReady", plan, order: null, href: "/start/continue?plan=p1&package=growth" })
    const t = text(html)
    expect(t).toMatch(/خطتك جاهزة: مطاعم · الجيزة/)
    expect(t).toMatch(/كمّل الدفع/)
    expect(t).toContain("799")
    expect(links(html)).toContain("/dashboard/credits?plan=p1&package=growth#buy")
    expect(t).not.toMatch(/كريدت|شركة/)
  })
  it("open order → the order page, with its status", () => {
    const html = render({ kind: "planReady", plan, order: { id: "o9", reference: "GW-X1", status: "PENDING_REVIEW", amountMinor: 79900 }, href: "/dashboard/billing/o9" })
    expect(links(html)).toContain("/dashboard/billing/o9")
    expect(text(html)).toMatch(/بنراجع تحويلك/)
    expect(text(html)).toMatch(/GW-X1/)
  })
  it("no package picked yet → checkout with the plan only", () => {
    const html = render({ kind: "planReady", plan: { ...plan, packageKey: null, packageName: null, priceMinor: null }, order: null, href: "/start/continue?plan=p1" })
    expect(links(html)).toContain("/dashboard/credits?plan=p1#buy")
  })
})
