import type { ReactNode } from "react"
import { Check, Minus } from "lucide-react"
import { PRICING } from "@/content/copy"
import { formatNumber } from "@/lib/client/format"
import { cn } from "@/lib/utils"
import { companiesOf, perLeadPrice, type PublicPackage } from "./plan-features"

const R = PRICING.compare.rows

const yes = (on: boolean) =>
  on ? <Check className="mx-auto h-5 w-5 text-[#0A6B66]" strokeWidth={3} aria-label="موجود" /> : <Minus className="mx-auto h-4 w-4 text-[#CBD5E1]" aria-label="مش موجود" />

/** Side-by-side plan comparison; every cell comes from the live package fields. */
export function CompareTable({ packages, creditsPerRecord }: { packages: PublicPackage[]; creditsPerRecord: number }) {
  const rows: { label: string; cell: (p: PublicPackage) => ReactNode; show?: boolean }[] = [
    { label: R.leads, cell: (p) => <span className="font-bold tabular-nums">{formatNumber(companiesOf(p, creditsPerRecord))}</span> },
    { label: R.perLead, cell: (p) => <span className="tabular-nums">{perLeadPrice(p, creditsPerRecord)} جنيه</span> },
    { label: R.ai, cell: (p) => (p.aiInsights ? <span className="tabular-nums">{formatNumber(p.aiInsights)}</span> : yes(false)), show: packages.some((p) => p.aiInsights > 0) },
    { label: R.research, cell: (p) => (p.deepResearch ? <span className="tabular-nums">{formatNumber(p.deepResearch)}</span> : yes(false)), show: packages.some((p) => p.deepResearch > 0) },
    { label: R.basics, cell: () => yes(true) },
    { label: R.export, cell: (p) => yes(p.exportAllowed) },
    { label: R.dashboard, cell: () => yes(true) },
    { label: R.library, cell: (p) => (p.libraryAccess && p.libraryAccess !== "NONE" ? <span className="font-semibold">{PRICING.compare.library[p.libraryAccess]}</span> : yes(false)) },
    { label: R.advanced, cell: (p) => yes(p.libraryAccess === "FULL"), show: packages.some((p) => p.libraryAccess === "FULL") },
    { label: R.replacement, cell: (p) => yes(!!p.replacementGuarantee), show: packages.some((p) => p.replacementGuarantee) },
    { label: R.priority, cell: (p) => yes(!!p.prioritySupport), show: packages.some((p) => p.prioritySupport) },
  ]
  return (
    <div className="overflow-x-auto rounded-2xl border border-mk-line bg-white shadow-mk-card">
      <table className="w-full min-w-[40rem] text-[0.9375rem]">
        <caption className="sr-only">مقارنة الباقات</caption>
        <thead>
          <tr className="border-b border-mk-line">
            <th scope="col" className="w-[34%] px-5 py-4 text-start text-sm font-semibold text-mk-body">
              الميزة
            </th>
            {packages.map((p) => (
              <th key={p.key} scope="col" className={cn("px-4 py-4 text-center", p.featured && "bg-[#101827] text-white")}>
                <span className="block text-base font-bold">{p.name}</span>
                <span className={cn("mt-0.5 block text-sm font-normal tabular-nums", p.featured ? "text-white/70" : "text-mk-body")}>
                  {new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 }).format(p.priceMinor / 100)} جنيه
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-mk-line">
          {rows
            .filter((r) => r.show !== false)
            .map((r) => (
              <tr key={r.label}>
                <th scope="row" className="px-5 py-3.5 text-start font-normal leading-7 text-mk-ink">
                  {r.label}
                </th>
                {packages.map((p) => (
                  <td key={p.key} className={cn("px-4 py-3.5 text-center text-mk-ink", p.featured && "bg-[#F4F7FB]")}>
                    {r.cell(p)}
                  </td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  )
}
