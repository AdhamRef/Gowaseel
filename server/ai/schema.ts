import { z } from "zod"
import { PROVIDER_NAME_RE } from "../public/confidential"

/**
 * Output contract of the opportunity engine. The model is asked for strict
 * JSON matching OPPORTUNITY_JSON_SCHEMA; every response is re-validated with
 * Zod and then passed through `checkGuardrails` before anything is saved.
 */

export const evidenceItemSchema = z.object({
  claim: z.string().trim().min(3).max(300),
  sourceUrl: z.string().max(500).nullable(),
  evidenceType: z.enum(["OBSERVED", "INDUSTRY_INFERENCE"]),
})

export const leadInsightSchema = z.object({
  leadRef: z.string().min(1).max(10),
  opportunityAngle: z.string().trim().min(10).max(450),
  relevanceReason: z.string().trim().min(10).max(500),
  suggestedService: z.string().trim().min(2).max(160),
  conversationAngle: z.string().trim().min(5).max(300),
  whatsappMessage: z.string().trim().min(20).max(700),
  emailSubject: z.string().trim().max(120).nullable(),
  emailOpening: z.string().trim().max(1200).nullable(),
  evidence: z.array(evidenceItemSchema).min(1).max(6),
  limitations: z.array(z.string().trim().min(3).max(240)).max(4),
  insufficientEvidence: z.boolean(),
})
export type LeadInsightOutput = z.infer<typeof leadInsightSchema>

export const batchOutputSchema = z.object({ leads: z.array(leadInsightSchema) })

/** JSON Schema for OpenAI structured outputs (strict mode: all keys required). */
export const OPPORTUNITY_JSON_SCHEMA = {
  name: "opportunity_batch",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["leads"],
    properties: {
      leads: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: [
            "leadRef", "opportunityAngle", "relevanceReason", "suggestedService", "conversationAngle",
            "whatsappMessage", "emailSubject", "emailOpening", "evidence", "limitations", "insufficientEvidence",
          ],
          properties: {
            leadRef: { type: "string" },
            opportunityAngle: { type: "string" },
            relevanceReason: { type: "string" },
            suggestedService: { type: "string" },
            conversationAngle: { type: "string" },
            whatsappMessage: { type: "string" },
            emailSubject: { type: ["string", "null"] },
            emailOpening: { type: ["string", "null"] },
            evidence: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["claim", "sourceUrl", "evidenceType"],
                properties: {
                  claim: { type: "string" },
                  sourceUrl: { type: ["string", "null"] },
                  evidenceType: { type: "string", enum: ["OBSERVED", "INDUSTRY_INFERENCE"] },
                },
              },
            },
            limitations: { type: "array", items: { type: "string" } },
            insufficientEvidence: { type: "boolean" },
          },
        },
      },
    },
  },
} as const

/**
 * Phrases that assert company-specific problems, purchase intent or invented
 * metrics. A match fails the lead (it is retried once on its own, then
 * skipped and its AI unit released) — we never "fix" the text silently.
 */
const FORBIDDEN_PATTERNS: { re: RegExp; reason: string }[] = [
  { re: /عند(ه|هم|ها)\s+مشكل(ة|ه)/, reason: "asserts a company-specific problem" },
  { re: /(بيعاني|بتعاني|بيعانوا|يعاني)/, reason: "asserts a company-specific problem" },
  { re: /(محتاج|محتاجين|محتاجة)\s+.{0,30}(بشكل\s+)?(عاجل|ضروري|فور[اًا]?)/, reason: "asserts urgent need" },
  { re: /(عايز|ناوي|مهتم)(ة|ه|ين)?\s+(ي|ت)?(شتري|شتروا|تعاقد|تعاقدوا|بشراء)/, reason: "asserts purchase intent" },
  { re: /(wants|plans|intends)\s+to\s+(buy|purchase)/i, reason: "asserts purchase intent" },
  { re: /\b(suffers|struggling)\b/i, reason: "asserts a company-specific problem" },
  { re: /[\d٠-٩][\d٠-٩.,]*\s*(ألف|الف|k|K)?\s*(متابع|followers|فولوور)/i, reason: "invents social media statistics" },
  { re: /[\d٠-٩][\d٠-٩.,]*\s*(موظف|employees)/i, reason: "invents employee counts" },
  { re: /(إيرادات|ايرادات|أرباح|ارباح|ميزانيت(ه|هم)|revenue|budget)\s*[^.\n]{0,20}[\d٠-٩]/i, reason: "invents financial figures" },
  { re: /(شوفنا|لاحظنا|بصينا على|راجعنا)\s+(صفحتك|صفحتكم|حسابك|حسابكم|موقعك|موقعكم)/, reason: "claims research that was not done" },
  { re: PROVIDER_NAME_RE, reason: "names the internal data source" },
]

export interface GuardrailContext {
  /** URLs we actually gave the model (website, research pages, source pages). */
  allowedUrls: string[]
  /** Whether any deep-research facts were provided for this lead. */
  researched: boolean
}

export interface GuardrailResult {
  ok: boolean
  violations: string[]
  /** Output with unverifiable source URLs removed (never adds content). */
  sanitized: LeadInsightOutput
}

export function checkGuardrails(out: LeadInsightOutput, ctx: GuardrailContext): GuardrailResult {
  const violations: string[] = []
  const text = [
    out.opportunityAngle, out.relevanceReason, out.suggestedService, out.conversationAngle,
    out.whatsappMessage, out.emailSubject ?? "", out.emailOpening ?? "", ...out.evidence.map((e) => e.claim),
  ].join("\n")
  for (const p of FORBIDDEN_PATTERNS) if (p.re.test(text)) violations.push(p.reason)

  const allowed = new Set(ctx.allowedUrls.map(stripUrl))
  const evidence = out.evidence.map((e) => {
    // A source URL must be one we supplied; otherwise it was invented.
    const sourceUrl = e.sourceUrl && allowed.has(stripUrl(e.sourceUrl)) ? e.sourceUrl : null
    return { ...e, sourceUrl }
  })
  // OBSERVED claims without a URL refer to the directory listing fields we
  // supplied; the UI attributes them to the listing's source.
  if (!ctx.researched && evidence.every((e) => e.evidenceType === "INDUSTRY_INFERENCE") && !out.insufficientEvidence && !out.limitations.length) {
    // Pure inference must say so to the customer.
    out = { ...out, limitations: ["الاقتراح مبني على طبيعة النشاط بشكل عام، مش على معلومات خاصة بالشركة دي."] }
  }
  return { ok: violations.length === 0, violations: [...new Set(violations)], sanitized: { ...out, evidence } }
}

function stripUrl(u: string) {
  return u.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[#?].*$/, "").replace(/\/+$/, "")
}
