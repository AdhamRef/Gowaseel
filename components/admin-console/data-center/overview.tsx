"use client"

import Link from "next/link"
import type { ReactNode } from "react"
import { AtSign, Building2, Globe, KeyRound, Mail, MapPin, Phone, Repeat2, Share2, ShieldCheck, Star } from "lucide-react"
import { ACTIVITY_LABEL } from "@/content/copy/quality"
import { getGovernorate } from "@/server/taxonomy/geo"
import { GROUP_ICON, categoryIcon } from "@/lib/ui/category-icons"
import { formatNumber } from "@/lib/client/format"
import { Callout, Panel } from "@/components/kit"
import { StageStrip } from "@/components/admin-app/admin-stage"
import { BarChart } from "@/components/kit/chart"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { SOURCE_LABELS } from "./source-labels"
import { STATUS_LABELS, groupName, typeName, type DcFilters } from "@/components/data-center/shared"

export interface DcStats {
  total: number
  last7: number
  prev7: number
  shareable: number
  deliveries: number
  campaigns: number
  activeGrants: number
  leadsTakenByGrants: number
  coverage: Record<"phone" | "email" | "social" | "website" | "rating" | "located" | "validated", number> & { avgRating: number | null }
  byStatus: { key: string | null; count: number }[]
  bySource: { key: string | null; count: number }[]
  byGovernorate: { key: string | null; count: number }[]
  byCategory: { key: string | null; count: number }[]
  byGroup: { key: string; count: number }[]
  byActivity: { key: string | null; count: number }[]
  growth: { day: string; count: number }[]
}

const pctOf = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0)

/** Size, growth, coverage and where the data is — every row opens the explorer pre-filtered. */
export function DcOverview({ stats: s, onExplore }: { stats: DcStats; onExplore: (f: DcFilters) => void }) {
  const delta = s.last7 - s.prev7
  const blocked = s.total - s.shareable
  return (
    <div className="space-y-5">
      <StageStrip
        items={[
          {
            label: "كل الأنشطة في المركز",
            value: formatNumber(s.total),
            hue: "plum",
            icon: <Building2 />,
            trend: s.last7 || s.prev7 ? { value: `${delta >= 0 ? "+" : ""}${formatNumber(delta)}`, direction: delta > 0 ? "up" : delta < 0 ? "down" : "flat", label: "مقارنة بالأسبوع اللي قبله" } : undefined,
            hint: `${formatNumber(s.last7)} اتضافت آخر 7 أيام`,
          },
          { label: "قابلة للمشاركة مع العملاء", value: formatNumber(s.shareable), hue: "emerald", icon: <Share2 />, hint: `${pctOf(s.shareable, s.total)}% من الإجمالي` },
          { label: "مرات التسليم في الحملات", value: formatNumber(s.deliveries), hue: "blue", icon: <Repeat2 />, hint: `في ${formatNumber(s.campaigns)} حملة` },
          { label: "عملاء عندهم وصول", value: formatNumber(s.activeGrants), hue: "amber", icon: <KeyRound />, hint: `خدوا ${formatNumber(s.leadsTakenByGrants)} نشاط من المركز` },
        ]}
      />

      {s.total > 0 && blocked > 0 ? (
        <Callout tone="warning" title={`${formatNumber(blocked)} نشاط مش هيظهر للعملاء`} icon={<ShieldCheck />}>
          <p>
            إنت شايف كل حاجة هنا، لكن العملاء اللي بتفتحلهم المركز بيشوفوا بس الأنشطة اللي مصدرها مسموح له بـ«إعادة الاستخدام». بيانات خرائط جوجل
            (Outscraper) مضبوطة دلوقتي على «عرض» بس، ومراجعة حقوقها لسه ما اتعملتش. لو قررت تشاركها، فعّل «إعادة استخدام» للمصدر ده.
          </p>
          <Button asChild size="sm" variant="outline" className="mt-3">
            <Link href="/admin/providers">افتح مصادر البيانات</Link>
          </Button>
        </Callout>
      ) : null}

      <div className="grid gap-5 *:min-w-0 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="الأنشطة الجديدة كل يوم" description="كل نشاط بيتحسب مرة واحدة حتى لو أكتر من عميل لقاه.">
          {/* Day labels need room: a week on phones, two weeks on wide screens. */}
          {([[7, "md:hidden"], [14, "hidden md:block"]] as const).map(([days, cls]) => (
            <div key={days} className={cls}>
              <BarChart
                caption={`الأنشطة الجديدة في آخر ${days} يوم`}
                data={s.growth.slice(-days).map((d) => ({ label: d.day.slice(8).replace(/^0/, ""), value: d.count }))}
                format={(n) => `${formatNumber(n)} نشاط`}
              />
            </div>
          ))}
        </Panel>
        <Panel title="اكتمال البيانات" description="نسبة الأنشطة اللي عندها كل معلومة.">
          <ul className="space-y-3.5">
            <Meter icon={<Phone />} label="تليفون" n={s.coverage.phone} total={s.total} onClick={() => onExplore({ hasPhone: "true" })} />
            <Meter icon={<Globe />} label="موقع إلكتروني" n={s.coverage.website} total={s.total} onClick={() => onExplore({ hasWebsite: "true" })} />
            <Meter icon={<Mail />} label="إيميل" n={s.coverage.email} total={s.total} onClick={() => onExplore({ hasEmail: "true" })} />
            <Meter icon={<AtSign />} label="سوشيال ميديا" n={s.coverage.social} total={s.total} />
            <Meter icon={<Star />} label="تقييم على خرائط جوجل" n={s.coverage.rating} total={s.total} extra={s.coverage.avgRating != null ? `متوسط ${s.coverage.avgRating.toFixed(1)}★` : undefined} />
            <Meter icon={<MapPin />} label="مكان على الخريطة" n={s.coverage.located} total={s.total} />
            <Meter icon={<ShieldCheck />} label="اتعملها فحص جودة" n={s.coverage.validated} total={s.total} />
          </ul>
        </Panel>
      </div>

      <div className="grid gap-5 *:min-w-0 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="حسب المحافظة">
          <BarList
            items={s.byGovernorate.slice(0, 12).map((b) => ({ key: b.key ?? "none", label: getGovernorate(b.key)?.ar ?? "مش معروفة", count: b.count, icon: <MapPin />, onClick: b.key ? () => onExplore({ governorateKey: b.key! }) : undefined }))}
          />
        </Panel>
        <Panel title="حسب مجال النشاط">
          <BarList
            items={s.byGroup.slice(0, 12).map((b) => {
              const Icon = GROUP_ICON[b.key] ?? Building2
              return { key: b.key, label: groupName(b.key), count: b.count, icon: <Icon />, onClick: b.key !== "unknown" && b.key !== "other" ? () => onExplore({ group: b.key }) : undefined }
            })}
          />
        </Panel>
        <Panel title="أكتر الأنواع">
          <BarList
            items={s.byCategory.slice(0, 12).map((b) => {
              const Icon = categoryIcon(b.key)
              return { key: b.key ?? "none", label: typeName(b.key), count: b.count, icon: <Icon />, onClick: b.key ? () => onExplore({ categoryKey: b.key! }) : undefined }
            })}
          />
        </Panel>
      </div>

      <div className="grid gap-5 *:min-w-0 lg:grid-cols-3">
        <Panel title="الأدلة على إن النشاط شغال" description="من فحص الجودة وقت التسليم.">
          <Stacked
            total={s.total}
            parts={s.byActivity.map((b) => ({ key: b.key ?? "none", label: b.key ? ACTIVITY_LABEL[b.key]?.label ?? b.key : "لسه ما اتفحصتش", count: b.count, tone: b.key ? ACTIVITY_LABEL[b.key]?.tone ?? "neutral" : "none" }))}
            onPick={(k) => k !== "none" && onExplore({ activity: k })}
          />
        </Panel>
        <Panel title="المصادر">
          <BarList items={s.bySource.map((b) => ({ key: b.key ?? "none", label: SOURCE_LABELS[b.key ?? ""] ?? b.key ?? "—", count: b.count, onClick: b.key ? () => onExplore({ source: b.key! }) : undefined }))} />
        </Panel>
        <Panel title="الحالة">
          <BarList items={s.byStatus.map((b) => ({ key: b.key ?? "none", label: STATUS_LABELS[b.key ?? ""]?.label ?? b.key ?? "—", count: b.count, onClick: b.key ? () => onExplore({ status: b.key! }) : undefined }))} />
        </Panel>
      </div>
    </div>
  )
}

function Meter({ icon, label, n, total, extra, onClick }: { icon: ReactNode; label: string; n: number; total: number; extra?: string; onClick?: () => void }) {
  const p = pctOf(n, total)
  const body = (
    <>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="flex items-center gap-2 font-medium [&_svg]:h-4 [&_svg]:w-4 [&_svg]:text-muted-foreground">
          {icon}
          {label}
        </span>
        <span className="text-muted-foreground num">
          {extra ? <span className="me-2 text-foreground">{extra}</span> : null}
          <span className="font-semibold text-foreground">{p}%</span> · {formatNumber(n)}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p} aria-label={`${label}: ${p}%`}>
        <div className="h-full rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${p}%` }} />
      </div>
    </>
  )
  return <li>{onClick ? <button type="button" onClick={onClick} className="block min-h-11 w-full rounded-lg text-start hover:opacity-80 md:min-h-0">{body}</button> : body}</li>
}

/** Horizontal ranked bars; rows with onClick open the explorer filtered to them. */
function BarList({ items }: { items: { key: string; label: string; count: number; icon?: ReactNode; onClick?: () => void }[] }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">لسه مفيش بيانات.</p>
  const max = Math.max(1, ...items.map((i) => i.count))
  return (
    <ul className="space-y-1">
      {items.map((i) => {
        const inner = (
          <span className="relative flex items-center justify-between gap-3 overflow-hidden rounded-lg px-2.5 py-2">
            <span aria-hidden className="absolute inset-y-0 start-0 rounded-lg bg-accent" style={{ width: `${Math.max(3, (i.count / max) * 100)}%` }} />
            <span className="relative flex min-w-0 items-center gap-2 text-sm font-medium [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0 [&_svg]:text-primary">
              {i.icon}
              <span className="truncate">{i.label}</span>
            </span>
            <span className="relative text-sm font-semibold num">{formatNumber(i.count)}</span>
          </span>
        )
        return (
          <li key={i.key}>
            {i.onClick ? (
              <button type="button" onClick={i.onClick} className="block min-h-11 w-full text-start transition-opacity md:min-h-0 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-lg">
                {inner}
                <span className="sr-only">افتحها في الاستكشاف</span>
              </button>
            ) : (
              inner
            )}
          </li>
        )
      })}
    </ul>
  )
}

const TONE_BG: Record<string, string> = { success: "bg-success", info: "bg-primary", neutral: "bg-muted-foreground/60", warning: "bg-warning", danger: "bg-destructive", none: "bg-muted-foreground/25" }

function Stacked({ parts, total, onPick }: { parts: { key: string; label: string; count: number; tone: string }[]; total: number; onPick: (k: string) => void }) {
  if (!total) return <p className="text-sm text-muted-foreground">لسه مفيش بيانات.</p>
  return (
    <div className="space-y-4">
      <div className="flex h-3 gap-px overflow-hidden rounded-full bg-secondary" aria-hidden>
        {parts.map((p) => (
          <div key={p.key} className={cn("h-full", TONE_BG[p.tone])} style={{ width: `${(p.count / total) * 100}%` }} />
        ))}
      </div>
      <ul className="space-y-1.5">
        {parts.map((p) => (
          <li key={p.key}>
            <button type="button" onClick={() => onPick(p.key)} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-1 md:min-h-0 py-0.5 text-sm hover:bg-muted">
              <span className="flex items-center gap-2">
                <span className={cn("h-2.5 w-2.5 rounded-full", TONE_BG[p.tone])} aria-hidden />
                {p.label}
              </span>
              <span className="num text-muted-foreground">
                {pctOf(p.count, total)}% · <span className="font-semibold text-foreground">{formatNumber(p.count)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
