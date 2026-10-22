import Link from "next/link"
import { Send, Target, Users } from "lucide-react"
import { HOME } from "@/content/copy"
import { PRIMARY_CTA, Section, SectionHead } from "./ui"

const ICONS = [<Target key="t" />, <Users key="u" />, <Send key="s" />]

/** 3 steps (spec §7.7). */
export function HowItWorks({ ctaHref = "#try" }: { ctaHref?: string }) {
  const h = HOME.how
  return (
    <Section id="how" labelledBy="how-title" className="bg-gradient-to-b from-white via-[#fdf6fa] to-white">
      <SectionHead id="how-title" title={h.headline} />
      <ol className="grid gap-8 md:grid-cols-3 md:gap-10">
        {h.steps.map((s, i) => (
          <li key={s.title} className="text-center md:text-right">
            <div className="flex justify-center md:justify-start">
              <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#EA2264] shadow-[0_12px_30px_-14px_rgba(234,34,100,0.55)] ring-1 ring-[#EA2264]/15 [&_svg]:h-7 [&_svg]:w-7">
                {ICONS[i]}
                <span className="absolute -left-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#640D5F] to-[#EA2264] text-xs font-bold text-white">{i + 1}</span>
              </span>
            </div>
            <div className="mt-6 h-0.5 bg-gradient-to-l from-[#EA2264]/30 to-[#F78D60]/30">
              <div className="mx-auto h-0.5 w-10 bg-[#EA2264] md:mx-0" />
            </div>
            <h3 className="mt-5 text-xl font-bold text-gray-800">{s.title}</h3>
            <p className="mt-2 text-[0.9375rem] leading-7 text-gray-600">{s.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-12 text-center">
        <Link href={ctaHref} data-cta="how-it-works" className={`${PRIMARY_CTA} px-8 py-4 text-base`}>
          {h.cta}
        </Link>
      </div>
    </Section>
  )
}
