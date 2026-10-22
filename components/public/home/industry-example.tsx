import { Building2, Lightbulb, MapPin, MessageCircle, Phone, Target } from "lucide-react"
import { PREVIEW, type Industry } from "@/content/copy"
import { ExampleBadge } from "./ui"

/** Illustrative lead card for one seller audience (labelled; no real names or numbers). */
export function IndustryExample({ industry }: { industry: Industry }) {
  const e = industry.example
  return (
    <article className="overflow-hidden rounded-3xl border border-gray-200 bg-white text-start shadow-[0_40px_80px_-40px_rgba(13,17,100,0.45)]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-gradient-to-l from-white to-[#fdf2f8] px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#640D5F] to-[#EA2264] text-white">
            <Building2 className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-bold text-zinc-800">{e.sampleCompany}</p>
            <p className="text-xs text-gray-500">
              حملة: {e.targetLabel} في {e.governorateLabel} — {e.offer}
            </p>
          </div>
        </div>
        <ExampleBadge>{PREVIEW.exampleBadge}</ExampleBadge>
      </header>
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 font-medium text-gray-700">
            <Phone className="h-3.5 w-3.5" aria-hidden /> تليفون لو متاح
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 font-medium text-gray-700">
            <MapPin className="h-3.5 w-3.5" aria-hidden /> العنوان والمصدر
          </span>
        </div>
        {[
          { icon: <Target className="h-4 w-4" />, t: PREVIEW.sections.relevance, b: e.relevance, cls: "bg-[#fdf2f8] text-[#C2185B]" },
          { icon: <Lightbulb className="h-4 w-4" />, t: PREVIEW.sections.opportunity, b: e.opportunity, cls: "bg-amber-50 text-amber-700" },
        ].map((x) => (
          <div key={x.t} className="flex gap-3">
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${x.cls}`} aria-hidden>
              {x.icon}
            </span>
            <div>
              <p className="text-sm font-bold text-zinc-800">{x.t}</p>
              <p className="text-sm leading-7 text-gray-600">{x.b}</p>
            </div>
          </div>
        ))}
        <div className="rounded-2xl bg-emerald-50 p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
            <MessageCircle className="h-4 w-4" aria-hidden /> {PREVIEW.sections.opener}
          </p>
          <p className="mt-1.5 text-sm leading-7 text-emerald-950">{e.opener}</p>
        </div>
      </div>
    </article>
  )
}
