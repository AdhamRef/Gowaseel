import Link from "next/link"
import { ArrowLeft, Briefcase, Camera, Code2, Megaphone, Package, Sparkles, type LucideIcon } from "lucide-react"
import { HOME, INDUSTRIES, type Industry } from "@/content/copy"
import { Section, SectionHead } from "./ui"

const ICONS: Record<Industry["icon"], LucideIcon> = { megaphone: Megaphone, camera: Camera, code: Code2, package: Package, sparkles: Sparkles, briefcase: Briefcase }

/** Industry examples; each opens the mini builder preconfigured (spec §7.6). */
export function IndustryGrid({ exclude }: { exclude?: string }) {
  const list = INDUSTRIES.filter((i) => i.landing && i.slug !== exclude)
  return (
    <Section id="industries" labelledBy="ind-title">
      <SectionHead id="ind-title" title={HOME.industries.headline} />
      <ul className={`grid gap-5 sm:grid-cols-2 ${list.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
        {list.map((i) => {
          const Icon = ICONS[i.icon]
          return (
            <li key={i.slug} className="group flex flex-col rounded-3xl border border-gray-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:border-[#EA2264]/30 hover:shadow-[0_24px_50px_-28px_rgba(234,34,100,0.45)]">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fdf2f8] text-[#C2185B]">
                <Icon className="h-6 w-6" aria-hidden />
              </span>
              <h3 className="mt-5 text-lg font-bold text-zinc-800">{i.seller}</h3>
              <p className="mt-2 flex-1 text-sm leading-7 text-gray-600">
                {i.example.targetLabel} في {i.example.governorateLabel} — {i.example.offer}.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Link href={`/?industry=${i.slug}#try`} scroll={false} className="inline-flex items-center gap-1 rounded-sm text-sm font-bold text-[#C2185B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA2264]/40">
                  {HOME.industries.cta} <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" aria-hidden />
                </Link>
                <Link href={`/for/${i.slug}`} className="rounded-sm text-sm font-medium text-gray-500 hover:text-zinc-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA2264]/40">
                  اعرف أكتر
                </Link>
              </div>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
