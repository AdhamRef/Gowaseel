import { Database, RefreshCcw, ShieldCheck } from "lucide-react"
import { HOME, POLICY } from "@/content/copy"
import { ResultsTable } from "@/components/dashboard-app/results-table"
import { InsightSections } from "@/components/dashboard-app/insight-panel"
import { DEMO_ROWS } from "./demo-data"
import { ExampleBadge, ProductFrame, Section, SectionHead } from "./ui"

/**
 * Product proof (spec §7.8): the REAL product components (results table and
 * lead panel) rendered with labelled illustrative data — not a mock-up.
 */
export function ProductProof() {
  const p = HOME.proof
  const lead = DEMO_ROWS[0]
  return (
    <Section id="product" labelledBy="proof-title">
      <SectionHead id="proof-title" title={p.headline} lead={p.lead} />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <ProductFrame title="نتايج الحملة — بنفس شكل حسابك" badge={<ExampleBadge>{p.exampleLabel}</ExampleBadge>}>
          <div className="relative max-h-[26rem] overflow-auto" tabIndex={0} aria-label="شركات توضيحية في حملة (قابلة للتمرير)">
            <ResultsTable rows={DEMO_ROWS} caption="شركات حملة توضيحية" aiColumns />
          </div>
        </ProductFrame>
        <ProductFrame title={`تفاصيل الشركة — ${lead.name}`} badge={<ExampleBadge>{p.exampleLabel}</ExampleBadge>}>
          <div className="relative max-h-[26rem] overflow-auto px-5 text-start" tabIndex={0} aria-label="تفاصيل شركة توضيحية (قابلة للتمرير)">
            <InsightSections row={lead} insight={lead.insight!} readOnly />
          </div>
        </ProductFrame>
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {[
          { icon: <Database className="h-5 w-5" />, t: p.sourcesTitle, b: p.sources },
          { icon: <RefreshCcw className="h-5 w-5" />, t: "البيانات بتختلف", b: POLICY.dataVaries },
          { icon: <ShieldCheck className="h-5 w-5" />, t: "حدود الذكاء الاصطناعي", b: POLICY.noIntent },
        ].map((x) => (
          <div key={x.t} className="rounded-2xl border border-gray-200 bg-white p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-zinc-800">
              <span className="text-[#C2185B]" aria-hidden>
                {x.icon}
              </span>
              {x.t}
            </p>
            <p className="mt-2 text-sm leading-7 text-gray-600">{x.b}</p>
          </div>
        ))}
      </div>
    </Section>
  )
}
