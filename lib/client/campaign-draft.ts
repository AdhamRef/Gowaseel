/**
 * Campaign draft — the hand-off contract between the public funnel (homepage
 * mini builder, industry pages, /start) and the logged-in campaign builder.
 * Lives in localStorage so visitors never retype their answers after signing
 * up. A tiny `gw_draft` cookie flags that a draft exists so the middleware
 * can route a freshly signed-up user to /start/continue instead of a picker.
 * Versioned; unknown shapes are dropped, older v1 drafts gain the new fields.
 */
export const DRAFT_KEY = "gw:campaign-draft"
export const DRAFT_COOKIE = "gw_draft"
export const DRAFT_VERSION = 1
/** Drafts older than this are ignored. */
export const DRAFT_TTL_DAYS = 30
export const DRAFT_COUNTS = [25, 50, 100, 150, 300] as const

export interface CampaignDraft {
  v: typeof DRAFT_VERSION
  /** Seller audience slug from content/copy/industries (when picked). */
  industry: string | null
  /** «إنت بتبيع إيه؟» answer as a label (chip or custom text). */
  seller: string | null
  offer: string
  /** Optional; used as the business-profile name (shown in openers). */
  businessName: string | null
  categoryKey: string | null
  /** Every targeted type, main one first (null = just categoryKey). */
  categoryKeys: string[] | null
  keywords: string | null
  /** Google Maps search keywords picked on /start (null = the type's suggestions). */
  terms: string[] | null
  governorateKey: string | null
  cityKey: string | null
  /** Campaign size chosen on the preview (companies). */
  count: number | null
  /** Last /start screen (0–4) for resume after refresh. */
  step: number
  /** Targeting priority (audience plan). Missing on older drafts = the default. */
  objective?: "best_fit" | "digital_growth" | "established" | "broad_reach"
  /** The saved audience plan these answers belong to (server id). */
  planId?: string | null
  source: "home" | "landing" | "start"
  updatedAt: string
}

/** Max search keywords carried by a draft or a builder link (the server caps them again). */
export const MAX_TERMS = 15

/** Keywords from storage / a URL: strings of 2–60 chars, no "|" (the URL separator), max 15. */
export function cleanTerms(v: unknown): string[] | null {
  const list = Array.isArray(v) ? v : typeof v === "string" ? v.split("|") : []
  const out = list.filter((x): x is string => typeof x === "string").map((x) => x.replace(/[|\s]+/g, " ").trim().slice(0, 60)).filter((x) => x.length >= 2)
  return out.length ? [...new Set(out)].slice(0, MAX_TERMS) : null
}

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().replace(/\s+/g, " ").slice(0, max) : null)

/** Validate/migrate anything read from storage. */
export function normalizeDraft(raw: unknown, now = new Date()): CampaignDraft | null {
  if (!raw || typeof raw !== "object") return null
  const r = raw as Record<string, unknown>
  if (r.v !== DRAFT_VERSION) return null
  const updatedAt = str(r.updatedAt, 40)
  if (!updatedAt || Number.isNaN(Date.parse(updatedAt))) return null
  if (now.getTime() - Date.parse(updatedAt) > DRAFT_TTL_DAYS * 86400_000) return null
  const source = r.source === "landing" || r.source === "start" ? r.source : "home"
  const count = typeof r.count === "number" && Number.isInteger(r.count) && r.count >= 1 && r.count <= 1000 ? r.count : null
  const step = typeof r.step === "number" && Number.isInteger(r.step) ? Math.max(0, Math.min(4, r.step)) : 0
  return {
    v: DRAFT_VERSION,
    industry: str(r.industry, 60),
    seller: str(r.seller, 80),
    offer: str(r.offer, 300) ?? "",
    businessName: str(r.businessName, 120),
    categoryKey: str(r.categoryKey, 64),
    keywords: str(r.keywords, 120),
    terms: cleanTerms(r.terms),
    categoryKeys: Array.isArray(r.categoryKeys) ? [...new Set(r.categoryKeys.filter((k): k is string => typeof k === "string" && /^[a-z0-9-]{2,64}$/.test(k)))].slice(0, 5) : null,
    governorateKey: str(r.governorateKey, 64),
    cityKey: str(r.cityKey, 64),
    count,
    step,
    source,
    updatedAt,
    objective: r.objective === "digital_growth" || r.objective === "established" || r.objective === "broad_reach" ? r.objective : "best_fit",
    planId: typeof r.planId === "string" && /^[a-f0-9]{24}$/.test(r.planId) ? r.planId : null,
  }
}

type DraftInput = Omit<CampaignDraft, "v" | "updatedAt" | "seller" | "businessName" | "count" | "step" | "terms" | "categoryKeys" | "objective" | "planId"> &
  Partial<Pick<CampaignDraft, "seller" | "businessName" | "count" | "step" | "terms" | "categoryKeys" | "objective" | "planId">>

export function makeDraft(input: DraftInput, now = new Date()): CampaignDraft {
  return normalizeDraft({ seller: null, businessName: null, count: null, step: 0, terms: null, categoryKeys: null, ...input, v: DRAFT_VERSION, updatedAt: now.toISOString() }, now)!
}

/** Enough answers to build a campaign (offer + who + where). */
export function isDraftComplete(d: Pick<CampaignDraft, "offer" | "categoryKey" | "keywords" | "governorateKey"> | null): boolean {
  return !!d && d.offer.trim().length >= 3 && (!!d.categoryKey || (d.keywords?.trim().length ?? 0) >= 2) && !!d.governorateKey
}

function setFlagCookie(on: boolean) {
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : ""
    document.cookie = on
      ? `${DRAFT_COOKIE}=1; Path=/; Max-Age=${DRAFT_TTL_DAYS * 86400}; SameSite=Lax${secure}`
      : `${DRAFT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`
  } catch {
    /* ignore */
  }
}

export function loadDraft(): CampaignDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY)
    return raw ? normalizeDraft(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function saveDraft(d: CampaignDraft) {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(d))
  } catch {
    /* storage unavailable: the URL still carries the answers */
  }
  setFlagCookie(isDraftComplete(d))
}

export function clearDraft() {
  try {
    window.localStorage.removeItem(DRAFT_KEY)
  } catch {
    /* ignore */
  }
  setFlagCookie(false)
}

/** Builder URL with the answers prefilled (validated again server-side by parseCampaignPrefill). */
export function builderUrl(d: Pick<CampaignDraft, "offer" | "categoryKey" | "keywords" | "governorateKey" | "cityKey"> & { terms?: string[] | null; categoryKeys?: string[] | null; count?: number | null }) {
  const qs = new URLSearchParams({ intent: "BUSINESS", mode: "AI_PROSPECTING", phone: "1" })
  if (d.offer) qs.set("offer", d.offer)
  if (d.categoryKey) qs.set("category", d.categoryKey)
  if (d.keywords) qs.set("keywords", d.keywords)
  if (d.terms?.length) qs.set("terms", d.terms.join("|"))
  if (d.categoryKeys && d.categoryKeys.length > 1) qs.set("types", d.categoryKeys.join("|"))
  if (d.governorateKey) qs.set("gov", d.governorateKey)
  if (d.cityKey) qs.set("city", d.cityKey)
  if (d.count) qs.set("count", String(d.count))
  return `/dashboard/campaigns/new?${qs}`
}

export const CONTINUE_PATH = "/start/continue"

/**
 * Where the funnel CTA goes. Signed-in users apply the draft right away;
 * visitors sign up first and land on /start/continue (draft applied there).
 */
export function continueUrl(_d: CampaignDraft, signedIn: boolean) {
  return signedIn ? CONTINUE_PATH : `/auth/signup?callbackUrl=${encodeURIComponent(CONTINUE_PATH)}`
}

/** True when the browser holds a complete funnel draft (flag cookie). */
export function hasDraftFlag() {
  try {
    return document.cookie.split(/;s*/).includes(`${DRAFT_COOKIE}=1`)
  } catch {
    return false
  }
}

/**
 * Where a brand-new account goes right after sign-up (email or Google).
 * Funnel paths (/start…, /onboarding for individuals) are kept; a saved draft
 * resumes at /start/continue; otherwise the guided campaign starts at /start.
 */
export function postSignupPath(callbackUrl: string | null | undefined, hasDraft: boolean) {
  const cb = callbackUrl && callbackUrl.startsWith("/") && !callbackUrl.startsWith("//") ? callbackUrl : null
  if (cb && (cb === "/start" || cb.startsWith("/start/") || cb.startsWith("/start?") || cb === "/onboarding" || cb.startsWith("/onboarding?"))) return cb
  return hasDraft ? CONTINUE_PATH : "/start"
}

/**
 * Terms consent given on the sign-up form right before «التسجيل بحساب جوجل».
 * Google accounts have no sign-up form submit, so the consent travels in a
 * short-lived cookie that /api/funnel/apply-draft and /onboarding honour.
 */
export const TERMS_COOKIE = "gw_terms"

export function rememberTermsConsent() {
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : ""
    document.cookie = `${TERMS_COOKIE}=1; Path=/; Max-Age=${60 * 60}; SameSite=Lax${secure}`
  } catch {
    /* ignore */
  }
}
