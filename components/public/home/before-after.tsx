import { Check, Eye, Lightbulb, MapPin, MessageCircle, Phone, Target } from "lucide-react"
import { HOME } from "@/content/copy"
import { DEMO_ROWS } from "./demo-data"
import { ExampleBadge, Section, SectionHead } from "./ui"

/** The same business shown as a plain lead vs a جو واصل result (spec §7.5). */
export function BeforeAfter() {
  const b = HOME.beforeAfter
  const r = DEMO_ROWS[0]
  const i = r.insight!
  return (
    <Section labelledBy="ba-title" className="bg-[#640D5F]/[0.03]">
      <SectionHead id="ba-title" title={b.headline} />
      <div className="mb-4 flex justify-center">
        <ExampleBadge>نفس الشركة في الحالتين — بيانات توضيحية</ExampleBadge>
      </div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        {/* Before */}
        <article className="rounded-3xl border border-gray-200 bg-white p-6 sm:p-7">
          <p className="text-base font-bold text-gray-500">{b.before.title}</p>
          <dl className="mt-5 divide-y divide-gray-100 rounded-2xl border border-gray-100 text-sm">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="text-gray-500">الاسم</dt>
              <dd className="font-semibold text-zinc-800">{r.name}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="text-gray-500">تليفون</dt>
              <dd className="font-semibold tabular-nums text-zinc-800" dir="ltr">
                {r.phones[0]}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="text-gray-500">عنوان</dt>
              <dd className="font-semibold text-zinc-800">{r.address}</dd>
            </div>
          </dl>
          <p className="mt-5 text-sm leading-7 text-gray-500">وبعدين؟ لسه محتاج تفكر تكلمهم عن إيه، وتكتب الرسالة من الصفر.</p>
        </article>

        {/* After */}
        <article className="overflow-hidden rounded-3xl border-2 border-[#EA2264]/30 bg-white shadow-[0_30px_70px_-35px_rgba(100,13,95,0.45)]">
          <header className="flex items-center justify-between gap-3 border-b border-gray-100 bg-gradient-to-l from-white to-[#fdf2f8] px-6 py-4">
            <div>
              <p className="text-base font-bold text-[#C2185B]">{b.after.title}</p>
              <p className="text-xs text-gray-500">
                {r.name} · {r.area}
              </p>
            </div>
          </header>
          <div className="space-y-4 p-6">
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 font-medium text-gray-700">
                <Phone className="h-3.5 w-3.5" aria-hidden /> تليفون متاح
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 font-medium text-gray-700">
                <MapPin className="h-3.5 w-3.5" aria-hidden /> العنوان + المصدر: {r.source}
              </span>
            </div>
            {[
              { icon: <Target className="h-4 w-4" />, t: "ليه الشركة دي؟", body: i.relevanceReason, cls: "bg-[#fdf2f8] text-[#C2185B]" },
              { icon: <Lightbulb className="h-4 w-4" />, t: "فكرة البيع", body: i.opportunityAngle, cls: "bg-amber-50 text-amber-700" },
            ].map((x) => (
              <div key={x.t} className="flex gap-3">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${x.cls}`} aria-hidden>
                  {x.icon}
                </span>
                <div>
                  <p className="text-sm font-bold text-zinc-800">{x.t}</p>
                  <p className="text-sm leading-7 text-gray-600">{x.body}</p>
                </div>
              </div>
            ))}
            <div className="rounded-2xl bg-emerald-50 p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <MessageCircle className="h-4 w-4" aria-hidden /> رسالة البداية — تعدّلها وتبعتها بنفسك
              </p>
              <p className="mt-1.5 text-sm leading-7 text-emerald-950">{i.whatsappMessage}</p>
            </div>
            <div className="rounded-xl border border-gray-100 bg-gray-50 p-3 text-xs leading-6 text-gray-600">
              <p className="flex items-center gap-1 font-bold text-gray-700">
                <Eye className="h-3.5 w-3.5" aria-hidden /> الأدلة
              </p>
              {i.evidence.map((e) => (
                <p key={e.claim}>
                  <span className={e.evidenceType === "OBSERVED" ? "font-semibold text-emerald-700" : "font-semibold text-gray-500"}>{e.evidenceType === "OBSERVED" ? "ملحوظ" : "استنتاج"}:</span> {e.claim}
                </p>
              ))}
            </div>
            <ul className="grid gap-1.5 text-xs text-gray-600 sm:grid-cols-2">
              {b.after.rows.map((x) => (
                <li key={x} className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600" strokeWidth={3} aria-hidden /> {x}
                </li>
              ))}
            </ul>
          </div>
        </article>
      </div>
    </Section>
  )
}
