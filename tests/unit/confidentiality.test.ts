import { readFileSync, readdirSync, statSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"
import { PROVIDER_NAME_RE, PUBLIC_BUSINESS_DATA_LABEL, mentionsProvider } from "@/server/public/confidential"
import { sourceLabel } from "@/server/search/results"
import { checkGuardrails, type LeadInsightOutput } from "@/server/ai/schema"
import { buildUserMessage } from "@/server/ai/prompt"

/**
 * Data-engine confidentiality: nothing customers can see names the vendors
 * behind Gomexo's data. The architecture keeps provider config server-side;
 * these checks catch text that slips through.
 */

const ROOT = path.resolve(__dirname, "../..")
/** Customer code + the server modules whose strings reach customers (results, exports, job events, errors). */
const INCLUDE = ["app", "components", "content", "lib", "server/search", "server/exports", "server/discovery", "server/providers/routing.ts", "server/public", "server/plans"]
const EXCLUDE = [
  /[\\/]app[\\/]admin[\\/]/,
  /[\\/]app[\\/]api[\\/]admin[\\/]/,
  /[\\/]admin-app[\\/]/,
  /[\\/]admin-console[\\/]/,
  /[\\/]server[\\/]public[\\/]confidential\.ts$/,
]

function files(p: string): string[] {
  if (statSync(p).isFile()) return /\.(ts|tsx)$/.test(p) ? [p] : []
  return readdirSync(p).flatMap((n) => files(path.join(p, n)))
}

/** String literals and JSX text only — comments, imports and identifiers (e.g. adapter keys) are internal. */
function visibleStrings(text: string): string[] {
  const out: string[] = []
  const code = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1")
  for (const m of code.matchAll(/"([^"\\\n]|\\.)*"|'([^'\\\n]|\\.)*'|`([^`\\]|\\.)*`/g)) out.push(m[0])
  for (const m of code.matchAll(/>([^<>{}\n]*[؀-ۿA-Za-z][^<>{}\n]*)</g)) out.push(m[1])
  return out.filter((s) => !/^["'`](@\/|\.\.?\/)/.test(s))
}

const SOURCES = INCLUDE.flatMap((d) => files(path.join(ROOT, d)))
  .filter((f) => !EXCLUDE.some((r) => r.test(f)))
  .map((f) => ({ f: path.relative(ROOT, f), text: readFileSync(f, "utf8") }))

/** Adapter keys compared in code (not shown to anyone) — e.g. `adapterKey === "outscraper"`. */
const INTERNAL_KEY = /^["'`](outscraper|google_places|apify|serpapi_maps|geoapify|osm_overpass|yellowpages_eg)(:[a-z-]+)?["'`]$/

describe("no provider names in customer-facing text", () => {
  it("customer code, copy and customer-facing server strings", () => {
    expect(SOURCES.length).toBeGreaterThan(200)
    expect(SOURCES.some((s) => s.f.replace(/\\/g, "/") === "server/exports/build.ts")).toBe(true)
    const found: string[] = []
    for (const s of SOURCES) for (const str of visibleStrings(s.text)) if (mentionsProvider(str) && !INTERNAL_KEY.test(str)) found.push(`${s.f}: ${str.slice(0, 100)}`)
    expect(found).toEqual([])
  })

  it("the scan itself catches a leak", () => {
    expect(visibleStrings(`const a = "زي ما خرائط جوجل قالت"`).some(mentionsProvider)).toBe(true)
    expect(visibleStrings(`<p>Google Maps (via Outscraper)</p>`).some(mentionsProvider)).toBe(true)
    // Google sign-in is a login method, not a data source.
    expect(mentionsProvider("الدخول بحساب جوجل")).toBe(false)
  })
})

describe("customer data labels", () => {
  it("every external source shows as public business data; Gomexo's own labels stay", () => {
    for (const k of ["outscraper", "google_places", "apify", "serpapi_maps", "geoapify", "osm_overpass", "yellowpages_eg", "some_future_vendor"]) {
      expect(sourceLabel(k)).toBe(PUBLIC_BUSINESS_DATA_LABEL)
    }
    expect(sourceLabel("demo")).toBe("بيانات تجريبية")
    expect(sourceLabel("owner_import")).not.toMatch(PROVIDER_NAME_RE)
  })
})

describe("AI never sees or says the data source", () => {
  const out = (msg: string): LeadInsightOutput => ({
    leadRef: "L1",
    opportunityAngle: "فكرة بيع مناسبة لمطعم بيقدم أكل بيتي في الجيزة",
    relevanceReason: "المطعم ممكن يستفيد من صفحة طلبات أونلاين بسيطة",
    suggestedService: "صفحة طلبات",
    conversationAngle: "اسأل عن طريقة استقبال الطلبات",
    whatsappMessage: msg,
    emailSubject: null,
    emailOpening: null,
    evidence: [{ claim: "مطعم في الجيزة", evidenceType: "INDUSTRY_INFERENCE", sourceUrl: null }] as LeadInsightOutput["evidence"],
    limitations: [],
    insufficientEvidence: false,
  })

  it("output that names the provider fails the guardrails", () => {
    const bad = checkGuardrails(out("أهلًا، لقيناكم على خرائط جوجل وحابين نعرض عليكم خدمة الطلبات أونلاين"), { allowedUrls: [], researched: false })
    expect(bad.violations).toContain("names the internal data source")
    const ok = checkGuardrails(out("أهلًا، إحنا بنساعد المطاعم تستقبل طلبات أونلاين، ينفع نتكلم دقيقتين؟"), { allowedUrls: [], researched: false })
    expect(ok.violations).not.toContain("names the internal data source")
  })

  it("the prompt doesn't send the listing's source", () => {
    const msg = buildUserMessage(
      { businessName: "شركتي", industry: null, description: null, services: [], offer: "تصميم منيو", idealCustomers: null, notes: null },
      [{ ref: "L1", name: "مطعم", category: "مطاعم", location: "الجيزة", address: null, website: null, socialLinks: [], hasPhone: true, hasEmail: false, source: "outscraper", research: [] }],
    )
    expect(msg).not.toMatch(PROVIDER_NAME_RE)
    expect(msg).not.toContain("listingSource")
  })
})
