import { describe, expect, it } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { AUTH, DASHBOARD, PAYMENT, showTrialBalance } from "@/content/copy"
import { AuthLayout, trustPoints } from "@/components/auth/auth-layout"
import { approvedView } from "@/components/dashboard-app/order-detail"
import { approvalNotice } from "@/server/payments/review"

/**
 * Phase 0 (FUNNEL.md): no free-preview promise while the trial is off (0.3),
 * and a paid plan's approval points at the campaign that already started (0.4).
 */
const PREVIEW = /معاين/

describe("free-preview claims follow caps.trial (0.3)", () => {
  it("signup lead promises a preview only when the trial is on", () => {
    expect(AUTH.signupLead(0)).not.toMatch(PREVIEW)
    expect(AUTH.signupLead(0)).toContain("مش هتدفع حاجة غير لما تختار رصيد عملاء")
    expect(AUTH.signupLead(10)).toContain("أول 10 عميل حقيقي")
  })

  it("auth trust row drops the preview half when the trial is off", () => {
    expect(trustPoints(false).map((t) => t.text).join(" ")).not.toMatch(PREVIEW)
    expect(trustPoints(true)[0].text).toBe("خطتك ومعاينتك ببلاش")
    const off = renderToStaticMarkup(<AuthLayout>x</AuthLayout>)
    expect(off).toContain("خطتك ببلاش")
    expect(off).not.toMatch(PREVIEW)
    expect(renderToStaticMarkup(<AuthLayout trial>x</AuthLayout>)).toContain("خطتك ومعاينتك ببلاش")
  })

  it("dashboard checklist and wallet tile are gated", () => {
    expect(DASHBOARD.checklistFirstCampaign(false)).not.toMatch(PREVIEW)
    expect(DASHBOARD.checklistFirstCampaign(true)).toMatch(PREVIEW)
    expect(showTrialBalance(false, 10)).toBe(false)
    expect(showTrialBalance(undefined, 10)).toBe(false)
    expect(showTrialBalance(true, 0)).toBe(false)
    expect(showTrialBalance(true, 10)).toBe(true)
  })
})

describe("approved plan order points at the running campaign (0.4)", () => {
  const base = { id: "o1", kind: "CREDITS" as const, creditsQuantity: 300, aiInsightsQuantity: 0, deepResearchQuantity: 0, includedCourseCredits: 0 }
  const planSnap = { name: "باقة النمو", audiencePlanId: "a".repeat(24) }

  it("notification: launched plan → results, never «ابدأ حملة»", () => {
    const n = approvalNotice({ ...base, itemSnapshot: planSnap }, { status: "LAUNCHED", jobId: "job1" })
    expect(n.link).toBe("/dashboard/results/job1")
    expect(n.title).toBe(PAYMENT.launchedTitle)
    expect(`${n.title} ${n.body}`).not.toMatch(/ابدأ حملة|campaigns\/new/)
  })

  it("notification: failed launch → the plan, legacy/top-up orders unchanged", () => {
    expect(approvalNotice({ ...base, itemSnapshot: planSnap }, { status: "FAILED", reason: "x" }).link).toBe(`/dashboard/plans/${"a".repeat(24)}`)
    const topUp = approvalNotice({ ...base, itemSnapshot: { name: "باقة النمو" } }, { status: "SKIPPED", reason: "NO_PLAN" })
    expect(topUp.link).toBe("/dashboard/billing/o1")
    const legacy = approvalNotice({ ...base, itemSnapshot: { name: "x", returnTo: { path: "/dashboard/campaigns/new?resume=1", label: "مطاعم" } } }, { status: "SKIPPED", reason: "NO_PLAN" })
    expect(legacy.title).toBe(PAYMENT.approvedNotification("مطاعم"))
  })

  it("order page: running plan → results; stopped plan → plan page", () => {
    const running = approvedView({ planId: "p1", jobId: "job1" }, null)
    expect(running.href).toBe("/dashboard/results/job1")
    expect(running.cta).toBe(PAYMENT.launchedCta)
    expect(`${running.title} ${running.body} ${running.cta}`).not.toMatch(/ابدأ حملة/)
    expect(approvedView({ planId: "p1", jobId: null }, null).href).toBe("/dashboard/plans/p1")
    expect(approvedView(null, null).href).toBe("/dashboard/campaigns/new")
  })
})
