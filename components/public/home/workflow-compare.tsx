import { ArrowLeft, Check, Clock } from "lucide-react"
import { HOME } from "@/content/copy"
import { Section, SectionHead } from "./ui"

/** Problem recognition + manual vs جو واصل workflow (spec §7.2). */
export function WorkflowCompare({ problem }: { problem?: string }) {
  const p = HOME.problem
  return (
    <Section labelledBy="problem-title" className="bg-gradient-to-b from-white to-[#fbf7fb]">
      <SectionHead id="problem-title" title={p.headline} lead={problem ?? p.body} />
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div className="rounded-3xl border border-gray-200 bg-white p-6 sm:p-8">
          <p className="flex items-center gap-2 text-base font-bold text-gray-500">
            <Clock className="h-5 w-5" aria-hidden /> {p.manual.title}
          </p>
          <ol className="mt-6 space-y-3">
            {p.manual.steps.map((s, i) => (
              <li key={s} className="flex items-center gap-3 rounded-xl bg-gray-50 px-4 py-3 text-[0.9375rem] text-gray-600">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gray-300 bg-white text-xs font-bold text-gray-500">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </div>
        <div className="hidden items-center lg:flex" aria-hidden>
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#640D5F] to-[#EA2264] text-white shadow-lg">
            <ArrowLeft className="h-5 w-5" />
          </span>
        </div>
        <div className="rounded-3xl border-2 border-[#EA2264]/30 bg-white p-6 shadow-[0_30px_60px_-36px_rgba(234,34,100,0.5)] sm:p-8">
          <p className="text-base font-bold text-[#C2185B]">{p.gowasel.title}</p>
          <ol className="mt-6 space-y-3">
            {p.gowasel.steps.map((s) => (
              <li key={s} className="flex items-center gap-3 rounded-xl bg-gradient-to-l from-[#fdf2f8] to-white px-4 py-3 text-[0.9375rem] font-semibold text-zinc-800">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#640D5F] to-[#EA2264] text-white">
                  <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
                </span>
                {s}
              </li>
            ))}
          </ol>
          <p className="mt-6 text-sm leading-7 text-gray-600">{p.transition}</p>
        </div>
      </div>
      <p className="mx-auto mt-10 max-w-2xl text-center text-base font-semibold leading-8 text-zinc-700 sm:text-lg">{p.costLine}</p>
    </Section>
  )
}
