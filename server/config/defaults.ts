import { z } from "zod"

/**
 * Admin-configurable settings with safe defaults. Values live in the
 * AdminConfig collection (versioned + audited); these defaults apply until an
 * admin saves a value. All prices/credits here are business hypotheses.
 */

export const searchConfigSchema = z.object({
  creditsPerRecord: z.number().int().min(1).max(100),
  unlockCostCredits: z.number().int().min(1).max(100),
  maxRequestedPerJob: z.number().int().min(1).max(5000),
  maxActiveJobsPerUser: z.number().int().min(1).max(20),
  maxJobsPerUserPerDay: z.number().int().min(1).max(1000),
  trialPreviewLimit: z.number().int().min(0).max(100),
  // Free previews hit real (often free-quota) sources: cap them platform-wide and per network.
  maxTrialJobsPerDay: z.number().int().min(0).max(10_000),
  maxTrialsPerIpPerDay: z.number().int().min(1).max(100),
  // Lead filters applied after retrieval: fetch at most this many source records per requested company.
  postFilterMaxFactor: z.number().int().min(1).max(10),
  // A record is "qualified" when it has at least one of these fields.
  qualificationAnyOf: z.array(z.enum(["phone", "website", "email"])).min(1),
  minCoverageScore: z.number().int().min(0).max(100),
  exportExpiryHours: z.number().int().min(1).max(24 * 30),
  maxExportsPerUserPerDay: z.number().int().min(1).max(500),
  enrichmentEnabled: z.boolean(),
  cacheFreshnessDays: z.number().int().min(1).max(365),
  evidenceRetentionDays: z.number().int().min(1).max(3650),
  // Lead validation (docs/LEAD_VALIDATION.md). Conservative: nothing is excluded by score unless an admin raises a minimum.
  statusMaxAgeDays: z.number().int().min(1).max(365),
  reviewRecentDays: z.number().int().min(30).max(3650),
  lowMatchThreshold: z.number().int().min(0).max(100),
  minMatchScore: z.number().int().min(0).max(100),
  minContactabilityScore: z.number().int().min(0).max(100),
  // Review recency (Outscraper Google Maps Reviews — billed per review): only for leads whose activity is uncertain.
  reviewRecencyEnabled: z.boolean(),
  reviewMaxChecksPerJob: z.number().int().min(0).max(500),
  reviewsPerCheck: z.number().int().min(1).max(10),
  reviewRefreshDays: z.number().int().min(1).max(365),
  reviewFailedRetryHours: z.number().int().min(1).max(720),
  // Used only while no review price is configured (free mode); vendor allowance is 500.
  reviewFreeQuotaPerMonth: z.number().int().min(0).max(100_000),
  // Website reachability (SSRF-safe GET of the homepage).
  websiteCheckEnabled: z.boolean(),
  websiteCheckRefreshDays: z.number().int().min(1).max(365),
})
export type SearchConfig = z.infer<typeof searchConfigSchema>

export const DEFAULT_SEARCH_CONFIG: SearchConfig = {
  creditsPerRecord: 1,
  unlockCostCredits: 1,
  maxRequestedPerJob: 500,
  maxActiveJobsPerUser: 2,
  maxJobsPerUserPerDay: 30,
  trialPreviewLimit: 10,
  maxTrialJobsPerDay: 40,
  maxTrialsPerIpPerDay: 3,
  postFilterMaxFactor: 3,
  qualificationAnyOf: ["phone", "website"],
  minCoverageScore: 0,
  exportExpiryHours: 24,
  maxExportsPerUserPerDay: 20,
  enrichmentEnabled: false,
  cacheFreshnessDays: 30,
  evidenceRetentionDays: 180,
  statusMaxAgeDays: 30,
  reviewRecentDays: 365,
  lowMatchThreshold: 50,
  minMatchScore: 0,
  minContactabilityScore: 0,
  reviewRecencyEnabled: false,
  reviewMaxChecksPerJob: 20,
  reviewsPerCheck: 1,
  reviewRefreshDays: 30,
  reviewFailedRetryHours: 24,
  reviewFreeQuotaPerMonth: 480,
  websiteCheckEnabled: false,
  websiteCheckRefreshDays: 14,
}

export const vodafoneCashConfigSchema = z.object({
  enabled: z.boolean(),
  destinationNumber: z.string().max(32),
  recipientName: z.string().max(120),
  instructionsAr: z.string().max(4000),
  supportTextAr: z.string().max(1000),
  orderExpiryHours: z.number().int().min(1).max(24 * 14),
  maxScreenshotBytes: z.number().int().min(50_000).max(15_000_000),
  maxScreenshotDimension: z.number().int().min(200).max(12_000),
  allowedMimeTypes: z.array(z.enum(["image/jpeg", "image/png", "image/webp"])).min(1),
  maxSubmissionsPerOrder: z.number().int().min(1).max(20),
  screenshotRetentionDays: z.number().int().min(1).max(3650),
})
export type VodafoneCashConfig = z.infer<typeof vodafoneCashConfigSchema>

// No real wallet number is committed. Checkout stays disabled until an admin
// configures the number in /admin/settings.
export const DEFAULT_VODAFONE_CASH_CONFIG: VodafoneCashConfig = {
  enabled: false,
  destinationNumber: "",
  recipientName: "",
  instructionsAr:
    "1. افتح تطبيق فودافون كاش أو اطلب ‎*9*7#‎.\n" +
    "2. اختار «تحويل أموال» وحوّل المبلغ المطلوب بالظبط للرقم الظاهر.\n" +
    "3. خد سكرين شوت لرسالة أو شاشة التأكيد.\n" +
    "4. ارجع لصفحة الطلب وارفع الصورة واكتب رقم العملية لو موجود.\n" +
    "التفعيل بيتم بعد مراجعة يدوية، مش أوتوماتيك.",
  supportTextAr: "لو عندك مشكلة في الدفع، ابعتلنا من صفحة «تواصل معانا» واكتب رقم الطلب.",
  orderExpiryHours: 72,
  maxScreenshotBytes: 5_000_000,
  maxScreenshotDimension: 8000,
  allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  maxSubmissionsPerOrder: 5,
  screenshotRetentionDays: 180,
}

/**
 * AI opportunity engine. The API key is NEVER stored here: it is read from
 * the `OPENAI_API_KEY` env var on the server. Prices are per 1M tokens in
 * USD and must be checked against the vendor's current price list.
 */
export const aiConfigSchema = z.object({
  enabled: z.boolean(),
  model: z.string().min(1).max(80),
  apiBaseUrl: z.string().url().max(200),
  inputPricePer1MUsd: z.number().min(0).max(1000),
  outputPricePer1MUsd: z.number().min(0).max(1000),
  usdToEgp: z.number().min(1).max(1000),
  maxOutputTokensPerLead: z.number().int().min(100).max(4000),
  batchSize: z.number().int().min(1).max(20),
  timeoutMs: z.number().int().min(5_000).max(180_000),
  retryCount: z.number().int().min(0).max(3),
  // 0 = no cap. Checked before every call; projected cost uses the token caps.
  maxCostPerCampaignEgp: z.number().min(0),
  dailyBudgetEgp: z.number().min(0),
  monthlyBudgetEgp: z.number().min(0),
  maxLeadsPerCampaign: z.number().int().min(1).max(1000),
  deepResearchEnabled: z.boolean(),
  maxDeepResearchPerCampaign: z.number().int().min(0).max(200),
  // Demo campaigns (fixture data) get a clearly-labelled template insight.
  mockForDemo: z.boolean(),
})
export type AiConfig = z.infer<typeof aiConfigSchema>

export const DEFAULT_AI_CONFIG: AiConfig = {
  enabled: false,
  model: "gpt-5-mini",
  apiBaseUrl: "https://api.openai.com/v1",
  inputPricePer1MUsd: 0.25,
  outputPricePer1MUsd: 2,
  usdToEgp: 50,
  maxOutputTokensPerLead: 900,
  batchSize: 5,
  timeoutMs: 90_000,
  retryCount: 1,
  maxCostPerCampaignEgp: 50,
  dailyBudgetEgp: 300,
  monthlyBudgetEgp: 3000,
  maxLeadsPerCampaign: 300,
  deepResearchEnabled: true,
  maxDeepResearchPerCampaign: 30,
  mockForDemo: true,
}

/**
 * AI audience plans (onboarding). One small structured call per genuinely
 * new plan; everything else (reopening, pricing, checkout) is free. When AI
 * is off, over quota or failing, plans use the deterministic fallback.
 */
export const audienceConfigSchema = z.object({
  /** Use the model at all (the "ai" config must also be enabled and the key set). */
  aiEnabled: z.boolean(),
  /** Small, cheap structured-output model. Prices below are per 1M tokens (USD). */
  model: z.string().min(1).max(80),
  inputPricePer1MUsd: z.number().min(0).max(1000),
  outputPricePer1MUsd: z.number().min(0).max(1000),
  maxOutputTokens: z.number().int().min(200).max(2000),
  timeoutMs: z.number().int().min(3_000).max(60_000),
  retryCount: z.number().int().min(0).max(2),
  /** Free generations (AI or not) per signed-in user per day / per anonymous IP per day. */
  maxGenerationsPerUserPerDay: z.number().int().min(1).max(100),
  maxGenerationsPerIpPerDay: z.number().int().min(1).max(100),
  /** Deliberate regenerations allowed per plan. */
  maxRegenerationsPerPlan: z.number().int().min(0).max(20),
  /** Shared, identity-free cache of generated targeting. */
  cacheTtlDays: z.number().int().min(1).max(365),
  maxPlansPerUser: z.number().int().min(1).max(200),
})
export type AudienceConfig = z.infer<typeof audienceConfigSchema>

export const DEFAULT_AUDIENCE_CONFIG: AudienceConfig = {
  aiEnabled: true,
  model: "gpt-5-nano",
  inputPricePer1MUsd: 0.05,
  outputPricePer1MUsd: 0.4,
  maxOutputTokens: 900,
  timeoutMs: 20_000,
  retryCount: 1,
  maxGenerationsPerUserPerDay: 5,
  maxGenerationsPerIpPerDay: 5,
  maxRegenerationsPerPlan: 2,
  cacheTtlDays: 30,
  maxPlansPerUser: 30,
}

/**
 * Paymob card/wallet checkout. Credentials are NEVER stored here — they come
 * from env (PAYMOB_SECRET_KEY, PAYMOB_PUBLIC_KEY, PAYMOB_HMAC_SECRET,
 * PAYMOB_INTEGRATION_IDS). Both this flag AND the env must be set.
 */
export const paymobConfigSchema = z.object({
  enabled: z.boolean(),
  apiBaseUrl: z.string().url().max(200),
})
export type PaymobConfig = z.infer<typeof paymobConfigSchema>

export const DEFAULT_PAYMOB_CONFIG: PaymobConfig = {
  enabled: false,
  apiBaseUrl: "https://accept.paymob.com",
}

/**
 * Phase 1 — buyer support and admin alerts. Every value is owner-provided and
 * starts EMPTY: an empty value hides the feature that needs it (no WhatsApp
 * button without a number, no review-time promise without a window). Never
 * fill these with guesses.
 */
export const supportConfigSchema = z.object({
  /** Business WhatsApp in international form (e.g. "+20 10 …"). Empty = no WhatsApp buttons. */
  businessWhatsapp: z.string().trim().max(32).refine((v) => v === "" || /^\+?[\d\s-]{8,20}$/.test(v), "رقم واتساب غير صحيح"),
  /** Support hours shown to buyers («من الأحد للخميس، 10–6»). Empty = not shown. */
  supportHoursAr: z.string().trim().max(160),
  /** Committed payment review window in minutes. null = no time promise is shown. */
  reviewWindowMinutes: z.number().int().min(5).max(7 * 24 * 60).nullable(),
  /** Extra alert emails for new payment proofs (merged with the ADMIN_EMAILS env var). */
  alertEmails: z.array(z.string().trim().toLowerCase().email().max(160)).max(10),
  /** Owner WhatsApp for alerts (shown to admins as a wa.me link; nothing is sent automatically). */
  alertWhatsapp: z.string().trim().max(32),
})
export type SupportConfig = z.infer<typeof supportConfigSchema>

export const DEFAULT_SUPPORT_CONFIG: SupportConfig = {
  businessWhatsapp: "",
  supportHoursAr: "",
  reviewWindowMinutes: null,
  alertEmails: [],
  alertWhatsapp: "",
}

export const CONFIG_KEYS = {
  search: "search",
  vodafoneCash: "payments.vodafoneCash",
  ai: "ai",
  audience: "audience",
  paymob: "payments.paymob",
  support: "support",
} as const

export const CONFIG_REGISTRY = {
  [CONFIG_KEYS.search]: { schema: searchConfigSchema, defaults: DEFAULT_SEARCH_CONFIG },
  [CONFIG_KEYS.vodafoneCash]: { schema: vodafoneCashConfigSchema, defaults: DEFAULT_VODAFONE_CASH_CONFIG },
  [CONFIG_KEYS.ai]: { schema: aiConfigSchema, defaults: DEFAULT_AI_CONFIG },
  [CONFIG_KEYS.audience]: { schema: audienceConfigSchema, defaults: DEFAULT_AUDIENCE_CONFIG },
  [CONFIG_KEYS.paymob]: { schema: paymobConfigSchema, defaults: DEFAULT_PAYMOB_CONFIG },
  [CONFIG_KEYS.support]: { schema: supportConfigSchema, defaults: DEFAULT_SUPPORT_CONFIG },
} as const

export type ConfigKey = keyof typeof CONFIG_REGISTRY
