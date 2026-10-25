import type { ReactNode } from "react"
import {
  Check,
  Copy,
  Database,
  FileSpreadsheet,
  Globe,
  Infinity as InfinityIcon,
  Lightbulb,
  ListPlus,
  Mail,
  MapPin,
  Phone,
  Search,
  SearchCheck,
  Users,
  X,
} from "lucide-react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { cn } from "@/lib/utils"
import { CARD, ExampleBadge, IconTile, MkHeading, MkSection } from "./ui"

const H = HOME.highlights.items

/** Inset "screen" at the bottom of a tile. */
function Visual({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mt-6 rounded-xl border border-mk-line bg-mk-canvas/70 p-4", className)}>{children}</div>
}

function Tile({ icon, title, body, visual, className }: { icon: ReactNode; title: string; body: string; visual?: ReactNode; className?: string }) {
  return (
    <li className={cn(CARD, "flex flex-col p-6 transition-shadow hover:shadow-mk-frame motion-reduce:transition-none", className)}>
      <IconTile>{icon}</IconTile>
      <h3 className="mt-4 text-lg font-bold text-mk-ink">{title}</h3>
      <p className="mt-1.5 text-[0.9375rem] leading-7 text-mk-body">{body}</p>
      {visual ? <div className="mt-auto">{visual}</div> : null}
    </li>
  )
}

const pill = "inline-flex items-center gap-1.5 rounded-full border border-mk-line bg-white px-2.5 py-1 text-xs font-semibold text-mk-body"

function ContactRow({ icon, label, ok }: { icon: ReactNode; label: string; ok: boolean }) {
  return (
    <li className="flex items-center gap-2.5 text-sm">
      <span className="text-mk-muted [&_svg]:h-4 [&_svg]:w-4">{icon}</span>
      <span className="flex-1 text-mk-ink">{label}</span>
      {ok ? (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
          <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden /> متاح
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-mk-muted">
          <X className="h-3.5 w-3.5" aria-hidden /> مش متاح
        </span>
      )}
    </li>
  )
}

/**
 * Bento overview of what the product does — every tile is a real behaviour,
 * with a small illustrative product state. Export / AI tiles appear only when live.
 */
export function Highlights({ caps }: { caps: PublicCapabilities }) {
  const h = HOME.highlights
  const extras = [
    caps.export && {
      key: "export",
      icon: <FileSpreadsheet />,
      ...H.export,
      visual: (
        <Visual className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-600/10 text-emerald-700">
            <FileSpreadsheet className="h-5 w-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-mk-ink" dir="ltr">
              campaign-giza.xlsx
            </span>
            <span className="text-xs text-mk-muted">بالعربي · Excel و CSV</span>
          </span>
        </Visual>
      ),
    },
    caps.ai && {
      key: "ai",
      icon: <Lightbulb />,
      ...H.ai,
      visual: (
        <Visual>
          <p className="text-xs font-bold text-mk-pink-ink">فكرة البيع</p>
          <p className="mt-1 text-sm leading-7 text-mk-ink">خطة محتوى شهرية وإعلانات لسكان المنطقة القريبة.</p>
        </Visual>
      ),
    },
    {
      key: "wallet",
      icon: <InfinityIcon />,
      ...H.wallet,
      visual: (
        <Visual className="flex flex-wrap gap-2">
          <span className={pill}>مفيش اشتراك</span>
          <span className={pill}>مفيش تجديد تلقائي</span>
          <span className={pill}>اللي ماتستخدمش بيرجع</span>
        </Visual>
      ),
    },
  ].filter((x): x is Exclude<typeof x, false | 0 | null | undefined> => !!x)

  return (
    <MkSection id="features" labelledBy="features-title" tone="canvas" texture="dots">
      <MkHeading id="features-title" eyebrow={h.eyebrow} title={h.headline} lead={h.lead} />
      <p className="-mt-6 mb-8 text-center sm:-mt-8">
        <ExampleBadge>الأمثلة جوه الكروت توضيحية</ExampleBadge>
      </p>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Tile
          className="lg:col-span-2"
          icon={<Search />}
          title={H.search.title}
          body={H.search.body}
          visual={
            <Visual>
              <div className="flex items-center gap-2 rounded-lg border border-mk-line bg-white px-3 py-2 text-sm text-mk-muted">
                <Search className="h-4 w-4" aria-hidden />
                <span className="text-mk-ink">عيادات أسنان</span>
                <span className="ms-auto inline-flex items-center gap-1 text-xs font-semibold text-mk-plum">
                  <MapPin className="h-3.5 w-3.5" aria-hidden /> {H.search.area}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {H.search.chips.map((c, i) => (
                  <span key={c} className={cn(pill, i === 1 && "border-mk-plum/30 bg-mk-plum/10 text-mk-plum")}>
                    {c}
                  </span>
                ))}
              </div>
            </Visual>
          }
        />
        <Tile
          icon={<Phone />}
          title={H.contacts.title}
          body={H.contacts.body}
          visual={
            <Visual>
              <ul className="space-y-2.5">
                <ContactRow icon={<Phone />} label="تليفون" ok />
                <ContactRow icon={<Globe />} label="موقع" ok />
                <ContactRow icon={<Mail />} label="إيميل" ok={false} />
              </ul>
            </Visual>
          }
        />
        <Tile
          icon={<Copy />}
          title={H.dedupe.title}
          body={H.dedupe.body}
          visual={
            <Visual className="space-y-2 text-sm">
              <p className="flex items-center gap-2 text-mk-ink">
                <SearchCheck className="h-4 w-4 text-emerald-700" aria-hidden /> مطعم مأكولات شرقية
              </p>
              <p className="flex items-center gap-2 text-mk-muted line-through decoration-mk-muted/60">
                <Copy className="h-4 w-4" aria-hidden /> مطعم مأكولات شرقية
              </p>
              <span className="inline-flex rounded-full bg-mk-ink/5 px-2.5 py-0.5 text-xs font-bold text-mk-body">مكرر · مش بيتحسب</span>
            </Visual>
          }
        />
        <Tile
          icon={<Users />}
          title={H.tracking.title}
          body={H.tracking.body}
          visual={
            <Visual className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-pink-50 px-2.5 py-1 text-xs font-bold text-pink-800">اتواصلت</span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">مهتم</span>
              <span className={pill}>
                <ListPlus className="h-3.5 w-3.5" aria-hidden /> عملاء الجيزة
              </span>
            </Visual>
          }
        />
        <Tile
          icon={<Database />}
          title={H.source.title}
          body={H.source.body}
          visual={
            <Visual className="flex items-center gap-2 text-sm">
              <span aria-hidden className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="font-semibold text-mk-ink">{caps.sources[0] ?? "مصدر البيانات"}</span>
              <span className="ms-auto text-xs text-mk-muted">اتجاب ١ أكتوبر</span>
            </Visual>
          }
        />
        {extras.map((x, i) => (
          <Tile
            key={x.key}
            className={cn(extras.length === 1 && "md:col-span-2 lg:col-span-3", extras.length === 2 && i === 0 && "lg:col-span-2", extras.length === 3 && i === 2 && "md:col-span-2 lg:col-span-1")}
            icon={x.icon}
            title={x.title}
            body={x.body}
            visual={x.visual}
          />
        ))}
      </ul>
    </MkSection>
  )
}
