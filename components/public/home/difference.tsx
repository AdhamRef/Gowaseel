import { Building2, Database, Lightbulb, MessageCircle, Sparkles } from "lucide-react"
import { HOME } from "@/content/copy"
import { Section, SectionHead } from "./ui"

const ICONS = [<Building2 key="b" />, <Lightbulb key="l" />, <MessageCircle key="m" />]

/** Product difference: 3 benefits, facts vs AI clearly marked (spec §7.4). */
export function Difference() {
  const d = HOME.difference
  return (
    <Section labelledBy="diff-title">
      <SectionHead id="diff-title" title={d.headline} />
      <ul className="grid gap-5 md:grid-cols-3">
        {d.items.map((it, i) => (
          <li key={it.title} className="flex flex-col rounded-3xl border border-gray-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-[0_24px_50px_-28px_rgba(234,34,100,0.45)] sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#640D5F] to-[#EA2264] text-white [&_svg]:h-6 [&_svg]:w-6">{ICONS[i]}</span>
              {it.kind === "fact" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-[0.6875rem] font-bold text-sky-800">
                  <Database className="h-3 w-3" aria-hidden /> من بيانات الشركة
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 text-[0.6875rem] font-bold text-violet-800">
                  <Sparkles className="h-3 w-3" aria-hidden /> اقتراح بالذكاء الاصطناعي
                </span>
              )}
            </div>
            <h3 className="mt-5 text-xl font-bold text-zinc-800">{it.title}</h3>
            <p className="mt-2 text-[0.9375rem] leading-7 text-gray-600">{it.body}</p>
          </li>
        ))}
      </ul>
      <p className="mx-auto mt-8 max-w-3xl rounded-2xl border border-gray-200 bg-gray-50 p-4 text-center text-sm leading-7 text-gray-600">{d.factsVsAi}</p>
    </Section>
  )
}
