import { createHash } from "crypto"

export const PROMPT_VERSION = "opp-v1"

/** What the customer sells (from BusinessProfile + campaign offer). */
export interface ProfileInput {
  businessName: string
  industry: string | null
  description: string | null
  services: string[]
  offer: string
  idealCustomers: string | null
  notes: string | null
}

export interface ResearchFact {
  url: string
  title: string | null
  description: string | null
  snippets: string[]
}

/** Public facts about one target business. Phones/emails are NOT sent. */
export interface LeadInput {
  ref: string
  name: string
  category: string | null
  location: string | null
  address: string | null
  website: string | null
  socialLinks: string[]
  hasPhone: boolean
  hasEmail: boolean
  source: string
  research: ResearchFact[]
}

export const SYSTEM_PROMPT = `You are a B2B sales research assistant for Egyptian businesses. You help a seller prepare a first, honest conversation with each target business.

Write every customer-facing field in natural, professional Egyptian Arabic (عامية مصرية مهذبة). Technical terms may stay in English. Be concise and practical. No motivational or corporate filler.

STRICT RULES — breaking any of them makes the answer unusable:
1. Never invent company-specific problems, incidents or weaknesses (e.g. "they have a theft problem", "their marketing is weak").
2. Never invent numbers: followers, ratings, revenue, employees, budgets, branches, years.
3. Never claim or imply the business wants, plans or needs to buy anything. Frame ideas as possibilities ("ممكن يكون مناسب", "غالبًا بيهتموا بـ").
4. Separate facts from inference. OBSERVED = directly stated in the lead's supplied fields or research snippets. INDUSTRY_INFERENCE = a reasonable, general expectation for this type of business.
5. sourceUrl must be one of the URLs given for that lead, or null. Never invent URLs.
6. The outreach message must not pretend the seller researched, visited or reviewed anything that is not in the supplied facts, and must not fake familiarity. No exaggerated claims about the seller.
7. If the facts are too thin for anything specific, give a modest industry-level suggestion, set insufficientEvidence = true and say so in limitations.
8. Answer for every lead, keep each lead independent, and copy each leadRef exactly.

Field guidance:
- opportunityAngle: 1–2 sentences: the commercial idea for approaching this business with the seller's offer.
- relevanceReason: why this offer is plausibly relevant to this type of business, grounded in the facts.
- suggestedService: which of the seller's services/products to lead with.
- conversationAngle: one line on how to open the conversation (a question, not a pitch).
- whatsappMessage: a short WhatsApp opener (max ~3 sentences), polite, ends with a light question. No placeholders like [Name] except the seller's own business name, which you know.
- emailSubject / emailOpening: a short professional email subject and first paragraph, or null if not useful.
- evidence: 1–4 items.
- limitations: what is unknown or assumed (0–3 short items).`

export function buildUserMessage(profile: ProfileInput, leads: LeadInput[]) {
  return JSON.stringify({
    seller: {
      businessName: profile.businessName,
      industry: profile.industry,
      description: profile.description,
      services: profile.services,
      offerToPromote: profile.offer,
      idealCustomers: profile.idealCustomers,
      notes: profile.notes,
    },
    leads: leads.map((l) => ({
      leadRef: l.ref,
      name: l.name,
      category: l.category,
      location: l.location,
      address: l.address,
      website: l.website,
      socialLinks: l.socialLinks,
      hasPublicPhone: l.hasPhone,
      hasPublicEmail: l.hasEmail,
      listingSource: l.source,
      research: l.research,
    })),
    task: `Return {"leads":[...]} with exactly one entry per lead (${leads.length} total).`,
  })
}

/** URLs the model may cite for a lead. */
export function allowedUrls(l: LeadInput) {
  return [l.website, ...l.socialLinks, ...l.research.map((r) => r.url)].filter((u): u is string => !!u)
}

/**
 * Cache key for one insight. Includes the seller's profile and offer, so an
 * insight is only ever reused for the same customer selling the same thing
 * to the same business facts (never across customers or offers).
 */
export function insightFingerprint(userId: string, model: string, profile: ProfileInput, lead: LeadInput) {
  const material = JSON.stringify({
    v: PROMPT_VERSION, m: model, u: userId,
    p: [profile.businessName, profile.industry, profile.description, profile.services, profile.offer, profile.idealCustomers, profile.notes],
    l: [lead.name, lead.category, lead.location, lead.address, lead.website, lead.socialLinks, lead.hasPhone, lead.hasEmail, lead.research],
  })
  return createHash("sha256").update(material).digest("hex").slice(0, 40)
}

/** Rough token estimate for budget projection (~3.5 chars/token for AR+EN JSON). */
export function estimateTokens(text: string) {
  return Math.ceil(text.length / 3.5)
}
