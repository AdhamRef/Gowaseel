import type { ReactNode } from "react"
import { Building2, Check, Download, Filter, Globe, ListPlus, Mail, MapPin, Phone, Plus, Search, Tag } from "lucide-react"
import { HueDot, StatusPill, type Hue } from "@/components/kit"
import { cn } from "@/lib/utils"

/**
 * Honest, illustrative product mockups for the marketing pages (Clay-style
 * spreadsheet). Every name, number and domain here is made up and labelled
 * "مثال توضيحي". Server-safe (no hooks).
 */

type Row = { name: string; cat: string; area: string; phone: string; web?: string; email?: string }

const PRESETS: Record<"default" | "business" | "individuals", { title: string; count: string; delivered: number; rows: Row[] }> = {
  default: {
    title: "أنشطة متنوعة · القاهرة والإسكندرية",
    count: "48 نتيجة",
    delivered: 48,
    rows: [
      { name: "عيادة النيل لطب الأسنان", cat: "عيادات أسنان", area: "المعادي", phone: "010 •••• 4821", web: "nile-dental.example", email: "info@•••.example" },
      { name: "مطعم بيت الكشري", cat: "مطاعم", area: "مدينة نصر", phone: "02 2••• ••18", web: "beit-koshary.example" },
      { name: "مكتب الأمل للمحاسبة", cat: "مكاتب محاسبة", area: "الدقي", phone: "012 •••• 9034", email: "office@•••.example" },
      { name: "صيدلية الشفاء", cat: "صيدليات", area: "سموحة", phone: "03 4••• ••62", web: "shefaa-ph.example" },
      { name: "معرض النور للأثاث", cat: "أثاث", area: "التجمع الخامس", phone: "011 •••• 7710", web: "elnour-home.example", email: "sales@•••.example" },
      { name: "مطبعة الفجر", cat: "مطابع", area: "العباسية", phone: "02 2••• ••95" },
    ],
  },
  business: {
    title: "مطاعم وكافيهات · القاهرة",
    count: "50 نتيجة",
    delivered: 50,
    rows: [
      { name: "كافيه ركن القهوة", cat: "كافيهات", area: "الزمالك", phone: "010 •••• 3302", web: "rokn-coffee.example" },
      { name: "مطعم سفرة الحارة", cat: "مطاعم", area: "مصر الجديدة", phone: "02 2••• ••47", web: "sofra.example", email: "hello@•••.example" },
      { name: "مشويات أبو علي", cat: "مطاعم", area: "مدينة نصر", phone: "012 •••• 6619" },
      { name: "بيتزا الشارع", cat: "مطاعم", area: "المعادي", phone: "011 •••• 2087", web: "street-pizza.example" },
      { name: "حلواني الصباح", cat: "حلويات", area: "شبرا", phone: "02 2••• ••31", email: "orders@•••.example" },
    ],
  },
  individuals: {
    title: "شركات برمجة وتسويق · القاهرة الجديدة",
    count: "32 نتيجة",
    delivered: 32,
    rows: [
      { name: "سوفت لاين للبرمجيات", cat: "شركات برمجيات", area: "التجمع الخامس", phone: "010 •••• 5520", web: "softline.example", email: "careers@•••.example" },
      { name: "وكالة بكسل للتسويق", cat: "وكالات تسويق", area: "التجمع الأول", phone: "012 •••• 1188", web: "pixel-agency.example" },
      { name: "داتا بريدج", cat: "تحليل بيانات", area: "مدينتي", phone: "011 •••• 9043", web: "databridge.example", email: "hi@•••.example" },
      { name: "استوديو كادر", cat: "تصميم وإنتاج", area: "الرحاب", phone: "010 •••• 7064" },
      { name: "كلاود نيست", cat: "استضافة وسحابة", area: "التجمع الخامس", phone: "02 2••• ••76", web: "cloudnest.example" },
    ],
  },
}

const COLS: { key: keyof Row; label: string; hue: Hue; icon: ReactNode; w: string; ltr?: boolean; optional?: boolean }[] = [
  { key: "name", label: "النشاط", hue: "blue", icon: <Building2 />, w: "min-w-[11.875rem]" },
  { key: "cat", label: "نوع النشاط", hue: "violet", icon: <Tag />, w: "min-w-[8.125rem]", optional: true },
  { key: "area", label: "المنطقة", hue: "emerald", icon: <MapPin />, w: "min-w-[7.5rem]" },
  { key: "phone", label: "التليفون", hue: "amber", icon: <Phone />, w: "min-w-[8.125rem]", ltr: true },
  { key: "web", label: "الموقع", hue: "teal", icon: <Globe />, w: "min-w-[10rem]", ltr: true },
  { key: "email", label: "الإيميل", hue: "coral", icon: <Mail />, w: "min-w-[9.375rem]", ltr: true, optional: true },
]

export function ProductPreview({
  preset = "default",
  compact = false,
  chips = true,
  className,
}: {
  preset?: keyof typeof PRESETS
  /** Fewer columns — for split heroes. */
  compact?: boolean
  /** Small floating example chips around the card (sm+ only). */
  chips?: boolean
  className?: string
}) {
  const data = PRESETS[preset]
  const cols = compact ? COLS.filter((c) => !c.optional) : COLS
  return (
    <figure className={cn("relative text-right", chips && "sm:pb-4 sm:pt-5", className)} aria-label="مثال توضيحي لنتايج حملة في جو واصل">
      {chips ? (
        <>
          <span
            aria-hidden
            className="card-sheen absolute end-4 top-0 z-10 hidden items-center gap-1.5 rounded-lg border border-border bg-white py-1 pe-2.5 ps-1 text-xs font-medium text-foreground sm:inline-flex lg:-end-3"
          >
            <HueDot hue="amber" icon={<Phone />} size="xs" />
            <Plus className="h-3 w-3 text-muted-foreground" />
            عمود التليفون
          </span>
          <span
            aria-hidden
            className="card-sheen absolute bottom-8 start-4 z-10 hidden items-center gap-1.5 rounded-lg border border-border bg-white py-1 pe-2.5 ps-1 text-xs font-medium text-foreground sm:inline-flex lg:-start-4"
          >
            <HueDot hue="emerald" icon={<Check />} size="xs" />
            <span className="tabular-nums">{data.delivered}</span> شركة اتسلّمت
          </span>
        </>
      ) : null}
      <div className="border-gradient overflow-hidden rounded-xl bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_30px_70px_-30px_rgba(16,24,40,0.28),0_12px_24px_-16px_rgba(16,24,40,0.12)]">
        {/* Table header bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <HueDot hue="blue" icon={<Search />} size="sm" />
            <span className="truncate text-[0.8125rem] font-semibold text-foreground">{data.title}</span>
            <StatusPill label="اكتمل" tone="success" dot className="hidden sm:inline-flex" />
          </div>
          <div aria-hidden className="flex items-center gap-1.5 text-xs">
            <span className="hidden h-7 items-center gap-1 rounded-md bg-[#f1f1ef] px-2 font-medium text-foreground sm:inline-flex">
              <Filter className="h-3.5 w-3.5" /> فلتر
            </span>
            <span className="inline-flex h-7 items-center gap-1 rounded-md border border-input bg-white px-2 font-medium text-foreground shadow-xs">
              <Download className="h-3.5 w-3.5" /> تصدير
            </span>
          </div>
        </div>

        {/* Grid */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[0.8125rem]">
            <caption className="sr-only">مثال توضيحي — مش بيانات حقيقية</caption>
            <thead>
              <tr className="bg-[#fafaf9]">
                <th scope="col" className="w-9 border-b border-l border-border px-2 py-2 text-center text-[0.6875rem] font-medium text-[#9b9b96]">
                  #
                </th>
                {cols.map((c) => (
                  <th key={c.key} scope="col" className={cn("whitespace-nowrap border-b border-l border-border px-3 py-2 text-right font-medium text-foreground", c.w)}>
                    <span className="flex items-center gap-1.5">
                      <HueDot hue={c.hue} icon={c.icon} size="sm" />
                      {c.label}
                    </span>
                  </th>
                ))}
                <th scope="col" className="whitespace-nowrap border-b border-border px-3 py-2 text-right">
                  <span className="inline-flex h-6 items-center gap-1 rounded-md border border-dashed border-[#d3d3cf] px-2 text-xs font-medium text-muted-foreground">
                    <Plus className="h-3 w-3" aria-hidden /> عمود
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={r.name} className={cn(i === 1 && "bg-[#f3f4fe]")}>
                  <td className="h-9 border-b border-l border-border px-2 text-center text-[0.6875rem] tabular-nums text-[#9b9b96]">{i + 1}</td>
                  {cols.map((c) => {
                    const v = r[c.key]
                    return (
                      <td key={c.key} className={cn("h-9 whitespace-nowrap border-b border-l border-border px-3", c.key === "name" ? "font-medium text-foreground" : "text-foreground/80")}>
                        {v ? (
                          <span dir={c.ltr ? "ltr" : undefined} className={cn(c.ltr && "inline-block tabular-nums", c.key === "web" && "text-focus")}>
                            {v}
                          </span>
                        ) : (
                          <span className="text-[#c4c4bf]">—</span>
                        )}
                      </td>
                    )
                  })}
                  <td className="h-9 border-b border-border" />
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-muted-foreground sm:px-4">
          <span className="tabular-nums">{data.count}</span>
          <span className="inline-flex items-center gap-1">
            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden /> المكرر والناقص مش بيتحسب
          </span>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-muted-foreground">مثال توضيحي — مش بيانات حقيقية</figcaption>
    </figure>
  )
}

/* ------------------------------------------------------------------ */
/* Mini UI snippets for "how it works" cards (illustrative only)       */
/* ------------------------------------------------------------------ */

const snippetBox = "rounded-lg border border-border bg-[#fafaf9] p-3 text-xs"

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-white px-2 shadow-xs">
      <span className="text-muted-foreground">{label}:</span>
      <span className="font-medium text-foreground">{value}</span>
    </span>
  )
}

export function FilterSnippet() {
  return (
    <div aria-hidden className={snippetBox}>
      <div className="flex flex-wrap gap-1.5">
        <Chip label="نوع النشاط" value="مطاعم" />
        <Chip label="المحافظة" value="القاهرة" />
        <Chip label="الحي" value="3 أحياء" />
        <span className="inline-flex h-7 items-center gap-1 rounded-md border border-dashed border-[#d3d3cf] bg-white px-2 text-muted-foreground">
          <Check className="h-3 w-3 text-emerald-600" /> لازم تليفون
        </span>
      </div>
    </div>
  )
}

export function CostSnippet() {
  return (
    <div aria-hidden className={cn(snippetBox, "space-y-2")}>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">النتايج المطلوبة</span>
        <span className="font-semibold tabular-nums text-foreground">50</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">أقصى حجز</span>
        <span className="font-semibold tabular-nums text-foreground">50 كريدت</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">غير المستخدم</span>
        <StatusPill label="بيرجع رصيدك" tone="success" />
      </div>
      <span className="mt-1 flex h-7 items-center justify-center rounded-md bg-foreground font-medium text-white">أكّد البحث</span>
    </div>
  )
}

export function ExportSnippet() {
  return (
    <div aria-hidden className={snippetBox}>
      <div className="overflow-hidden rounded-md border border-border bg-white">
        {[
          ["مطعم سفرة الحارة", "مصر الجديدة"],
          ["بيتزا الشارع", "المعادي"],
          ["كافيه ركن القهوة", "الزمالك"],
        ].map(([n, a], i) => (
          <div key={n} className={cn("flex items-center justify-between gap-2 px-2.5 py-1.5", i && "border-t border-border")}>
            <span className="truncate font-medium text-foreground">{n}</span>
            <span className="shrink-0 text-muted-foreground">{a}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5">
        <span className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-md border border-input bg-white font-medium text-foreground">
          <ListPlus className="h-3.5 w-3.5" /> حفظ في قائمة
        </span>
        <span className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-md bg-foreground font-medium text-white">
          <Download className="h-3.5 w-3.5" /> CSV / Excel
        </span>
      </div>
    </div>
  )
}
