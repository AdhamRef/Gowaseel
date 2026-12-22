import { readdirSync, readFileSync, statSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"
import { GLOSSARY } from "@/content/copy"

/**
 * Phase 7 copy QA — scans every customer-facing source file (marketing,
 * funnel, auth, dashboard, copy deck) against the glossary and the
 * honest-claims checklist (GOWASEL_CONVERSION_TRANSFORMATION.md, App. A/C).
 * Admin screens, API code and legal pages (which keep legal meaning) are out of scope.
 */
const ROOT = path.resolve(__dirname, "../..")
const INCLUDE = ["app", "components", "content/copy", "lib/public"]
/** Single customer-facing files outside those folders (pricing cards, social proof). */
const INCLUDE_FILES = ["content/plans.ts", "content/social-proof.ts", "content/social-proof-mocks.ts"]
const EXCLUDE = [/[\\/]_legacy[\\/]/, /[\\/]app[\\/]admin[\\/]/, /[\\/]app[\\/]api[\\/]/, /[\\/]admin-app[\\/]/, /[\\/]admin-console[\\/]/, /[\\/]components[\\/]ui[\\/]/, /[\\/]app[\\/](terms|privacy|acceptable-use)[\\/]/, /glossary\.ts$/]

function files(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name)
    if (statSync(p).isDirectory()) out.push(...files(p))
    else if (/\.(ts|tsx)$/.test(name) && !EXCLUDE.some((r) => r.test(p))) out.push(p)
  }
  return out
}

const SOURCES = [...INCLUDE.flatMap((d) => files(path.join(ROOT, d))), ...INCLUDE_FILES.map((f) => path.join(ROOT, f))].map((f) => ({ f: path.relative(ROOT, f), text: readFileSync(f, "utf8") }))

/** Customer-visible Arabic only: string literals and JSX text (skips code identifiers). */
const arabicLines = (text: string) =>
  text
    .split("\n")
    .map((l, i) => ({ l, n: i + 1 }))
    .filter(({ l }) => /[؀-ۿ]/.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l))

function findings(re: RegExp) {
  const out: string[] = []
  for (const s of SOURCES) for (const { l, n } of arabicLines(s.text)) if (re.test(l)) out.push(`${s.f}:${n}: ${l.trim().slice(0, 120)}`)
  return out
}

const NOT_LETTER = "(^|[^\\p{L}])"
const END = "([^\\p{L}]|$)"

describe("glossary (one Arabic term per concept)", () => {
  it("brand is always «جوميكسو»", () => {
    expect(findings(/جواسل/)).toEqual([])
  })
  it("companies are «شركة», never «ليد» / «سجل» / «صف»", () => {
    expect(findings(new RegExp(`${NOT_LETTER}(ليد|ليدز|الليدز|صف|صفوف|الصفوف|الصف)${END}`, "u"))).toEqual([])
  })
  it("a campaign is «حملة», never «جدول»", () => {
    expect(findings(new RegExp(`${NOT_LETTER}(جدول|الجدول|جداول|الجداول)${END}`, "u"))).toEqual([])
  })
  it("category wording is «نوع النشاط», not «التصنيف» / «الكاتيجوري»", () => {
    expect(findings(/الكاتيجوري|التصنيف/)).toEqual([])
  })
  it("the glossary itself keeps one term per concept", () => {
    const terms = Object.values(GLOSSARY).map((t) => t.ar)
    expect(new Set(terms).size).toBe(terms.length)
  })
})

describe("honest-claims checklist", () => {
  it("no fake urgency, scarcity or guarantees", () => {
    expect(findings(/لفترة محدودة|آخر فرصة|العرض ينتهي|عرض خاص|مضمون|بنضمن|نضمن|ضمان استرجاع|الأكثر اختيار|الأكثر مبيع/)).toEqual([])
  })
  it("no promised approval / delivery times", () => {
    expect(findings(/خلال\s+[0-9٠-٩]+\s*(دقيقة|دقايق|ساعة|ساعات|يوم|أيام)|في نفس اليوم|فورًا|تفعيل فوري/)).toEqual([])
  })
  it("no claims of buying intent or automatic sending", () => {
    expect(findings(/محتاجين خدمتك أكيد|عملاء جاهزين يشتروا|نية شراء مؤكدة|بيبعت الرسايل تلقائي(?!\s*[؟?])|إرسال تلقائي للرسايل/)).toEqual([])
  })
  it("no invented social proof (testimonials, logos, customer counts)", () => {
    expect(findings(/آراء العملاء|قالوا عننا|شركة بتثق فينا|أكتر من\s+[0-9٠-٩]+\s+(عميل|شركة بتستخدم)|عملاءنا بيقولوا/)).toEqual([])
  })
  it("every illustrative sample in the funnel is labelled", () => {
    const funnel = SOURCES.filter((s) => /components[\\/](funnel|public[\\/]landing)[\\/](preview-view|lead-anatomy|step-journey|hero-interactive|value)\.tsx$/.test(s.f))
    expect(funnel.length).toBeGreaterThanOrEqual(4)
    for (const s of funnel) expect(s.text, s.f).toMatch(/ExampleBadge|exampleBadge|exampleLabel|مثال توضيحي/)
  })
})
