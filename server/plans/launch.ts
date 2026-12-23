import type { PaymentOrder } from "@prisma/client"
import { prisma } from "../db"
import { logger } from "../logger"
import { getConfig } from "../config/adminConfig"
import { aiAvailability } from "../ai/engine"
import { createSearchJob } from "../search/service"
import { createProfile, getOwnedProfile, listProfiles } from "../profiles/service"
import { trackServer } from "../analytics/ingest"
import { notifyUser } from "../notify"
import { PAYMENT } from "@/content/copy/payment"
import { isAppError } from "../errors"
import { compilePlan } from "./compile"
import { activeFilterSupport } from "./source"
import { joinArabic, categoryChips, areaLabel } from "./presentation"
import { planConfigSchema, planInputsSchema } from "./schema"

/**
 * Paid execution of a saved audience plan — called ONLY after the payment is
 * confirmed (admin approval today, the verified Paymob webhook later).
 *
 * Exactly once: the job's idempotency key is `plan_<planId>_<attempt>`, where
 * attempt = campaigns already run for the plan. A repeated approval, webhook
 * retry, refresh or double click lands on the same key → the same job.
 * Criteria are compiled from the saved plan and never relaxed to fill the
 * quantity; a shortfall ends PARTIAL and unused credits are released.
 */

export type LaunchResult = { status: "LAUNCHED"; jobId: string } | { status: "SKIPPED"; reason: string } | { status: "FAILED"; reason: string }

const log = logger.child({ module: "plan-launch" })

function planIdOf(order: Pick<PaymentOrder, "itemSnapshot">): string | null {
  const id = (order.itemSnapshot as { audiencePlanId?: unknown } | null)?.audiencePlanId
  return typeof id === "string" && /^[a-f0-9]{24}$/.test(id) ? id : null
}

async function profileFor(userId: string, planProfileId: string | null | undefined, inputs: ReturnType<typeof planInputsSchema.parse>) {
  if (planProfileId) {
    const owned = await getOwnedProfile(userId, planProfileId).catch(() => null)
    if (owned) return owned.id
  }
  const existing = (await listProfiles(userId)).find((p) => p.mainOffer.trim() === inputs.offer.trim())
  if (existing) return existing.id
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } })
  const name = user?.name?.trim() && user.name.trim().length >= 2 ? user.name.trim() : "شركتي"
  const p = await createProfile(userId, {
    businessName: name, industry: inputs.industry, mainOffer: inputs.offer, idealCustomers: inputs.customAudience, services: [],
    targetCategories: inputs.categoryKeys, targetGovernorates: [inputs.governorateKey], targetCities: inputs.cityKey ? [inputs.cityKey] : [],
  })
  return p.id
}

export async function launchPaidPlan(orderId: string): Promise<LaunchResult> {
  const order = await prisma.paymentOrder.findUnique({ where: { id: orderId } })
  if (!order || order.kind !== "CREDITS") return { status: "SKIPPED", reason: "NOT_A_PACKAGE_ORDER" }
  // Never before a confirmed payment.
  if (order.status !== "APPROVED") return { status: "SKIPPED", reason: "NOT_PAID" }
  const planId = planIdOf(order)
  if (!planId) return { status: "SKIPPED", reason: "NO_PLAN" }
  const plan = await prisma.audiencePlan.findFirst({ where: { id: planId, userId: order.userId } })
  if (!plan) return { status: "SKIPPED", reason: "PLAN_NOT_FOUND" }
  if (plan.searchJobId) return { status: "LAUNCHED", jobId: plan.searchJobId }
  if (plan.status === "COMPLETED" || plan.status === "CANCELED") return { status: "SKIPPED", reason: plan.status }

  await prisma.audiencePlan.update({ where: { id: plan.id }, data: { status: "PAID", orderId: order.id } })
  try {
    const inputs = planInputsSchema.parse(plan.inputs)
    const config = planConfigSchema.parse(plan.config)
    const search = await getConfig("search")
    const companies = Math.max(1, Math.floor(order.creditsQuantity / Math.max(1, search.creditsPerRecord)))
    const compiled = compilePlan(inputs, config, { requestedCount: companies, support: await activeFilterSupport() })
    const businessProfileId = await profileFor(order.userId, plan.businessProfileId, inputs)
    const ai = await aiAvailability()
    const productMode = ai.available && (order.aiInsightsQuantity ?? 0) > 0 ? "AI_PROSPECTING" : "BASIC"
    // The website reading sold with the package, never more than what is left of it.
    const wallet = await prisma.wallet.findUnique({ where: { userId: order.userId }, select: { researchAvailable: true } })
    const deepResearchCount = Math.min(order.deepResearchQuantity ?? 0, wallet?.researchAvailable ?? 0)
    const attempt = (await prisma.searchJob.count({ where: { audiencePlanId: plan.id } })) + 1
    const types = joinArabic(categoryChips(config.categoryKeys).map((c) => c.label)) || inputs.customAudience || "شركات"
    const job = await createSearchJob(order.userId, compiled.request, `plan_${plan.id}_${attempt}`, {
      productMode,
      businessProfileId,
      campaignName: `${types} · ${areaLabel(inputs)}`.slice(0, 120),
      offerOverride: inputs.offer,
      deepResearchCount,
      audiencePlanId: plan.id,
    })
    await prisma.audiencePlan.update({ where: { id: plan.id }, data: { status: "GENERATING", searchJobId: job.id, businessProfileId, launchError: null } })
    await trackServer("campaign_generation_started", { userId: order.userId, dedupeKey: `campaign_generation_started:${job.id}`, props: { jobId: job.id, orderId: order.id, count: companies } })
    if (compiled.dropped.criteria.length) log.info({ planId: plan.id, dropped: compiled.dropped.criteria }, "criteria not supported by the active source")
    return { status: "LAUNCHED", jobId: job.id }
  } catch (e) {
    const reason = isAppError(e) ? e.message : "مقدرناش نبدأ الحملة تلقائيًا."
    await prisma.audiencePlan.update({ where: { id: plan.id }, data: { status: "PAID", launchError: reason.slice(0, 300) } }).catch(() => {})
    log.warn({ planId: plan.id, orderId, err: e instanceof Error ? e.message : e }, "paid plan launch failed")
    await notifyUser({
      userId: order.userId, type: "PLAN_LAUNCH_FAILED", title: "حملتك محتاجة خطوة منك",
      body: `${reason} رصيدك محفوظ — افتح الخطة واضغط «ابدأ الحملة».`, link: `/dashboard/plans/${plan.id}`, email: true, mail: { status: PAYMENT.mail.planStep, tone: "warning", ctaLabel: PAYMENT.planCta },
    }).catch(() => {})
    return { status: "FAILED", reason }
  }
}

/** Customer-initiated (re)launch of a paid plan: same exactly-once rules. */
export async function relaunchPlan(userId: string, planId: string): Promise<LaunchResult> {
  const plan = await prisma.audiencePlan.findFirst({ where: { id: planId, userId } })
  if (!plan?.orderId) return { status: "SKIPPED", reason: "NOT_PAID" }
  return launchPaidPlan(plan.orderId)
}
