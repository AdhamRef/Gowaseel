import Link from "next/link"
import type { ReactNode } from "react"
import { AppWindow, ArrowLeft, Briefcase, Camera, Code, Flag, HelpCircle, Inbox, MapPin, Target } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { HOME, getIndustry } from "@/content/copy"
import { cn } from "@/lib/utils"
import { BTN_PRIMARY, CARD, ExampleBadge, IconTile, MkHeading, MkSection } from "./ui"

const TAB_ICONS: Record<string, ReactNode> = { freelancers: <Code />, "cctv-security": <Camera />, "software-companies": <AppWindow /> }

type UseCase = (typeof HOME.useCases.items)[number]

function startHref(u: UseCase) {
  // The industry seed fills the seller step; offer/target/area override its example.
  const q = new URLSearchParams(u.seed)
  q.set("industry", u.slug)
  q.set("offer", u.sells)
  return `/start?${q.toString()}`
}

function Field({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-mk-line bg-mk-canvas/60 px-4 py-3">
      <IconTile size="sm">{icon}</IconTile>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-mk-muted">{label}</p>
        <p className="mt-0.5 font-bold text-mk-ink">{value}</p>
      </div>
    </div>
  )
}

function Point({ icon, label, children, muted = false }: { icon: ReactNode; label: string; children: ReactNode; muted?: boolean }) {
  return (
    <div className="flex gap-3">
      <IconTile size="sm" tone="accent">
        {icon}
      </IconTile>
      <div>
        <p className="text-sm font-bold text-mk-pink-ink">{label}</p>
        <p className={cn("mt-1 text-[0.9375rem] leading-7", muted ? "text-mk-body" : "text-mk-ink")}>{children}</p>
      </div>
    </div>
  )
}

/** Three concrete prospecting scenarios; each CTA opens /start prefilled with it. */
export function UseCases({ initial }: { initial?: string }) {
  const c = HOME.useCases
  const L = c.labels
  const first = c.items.find((u) => u.slug === initial)?.slug ?? c.items[0].slug
  return (
    <MkSection id="use-cases" labelledBy="use-cases-title" texture="grid">
      <MkHeading id="use-cases-title" eyebrow={c.eyebrow} title={c.headline} lead={c.lead} />
      <Tabs defaultValue={first} dir="rtl" className="gap-6">
        <TabsList className="mx-auto h-auto w-full max-w-xl flex-wrap justify-center gap-1 rounded-2xl bg-mk-canvas p-1.5 sm:flex-nowrap">
          {c.items.map((u) => (
            <TabsTrigger
              key={u.slug}
              value={u.slug}
              className="h-10 flex-1 gap-2 rounded-xl px-4 text-sm font-bold text-mk-body data-[state=active]:bg-white data-[state=active]:text-mk-plum data-[state=active]:shadow-mk-card [&_svg]:h-4 [&_svg]:w-4"
            >
              <span aria-hidden>{TAB_ICONS[u.slug]}</span>
              {u.tab}
            </TabsTrigger>
          ))}
        </TabsList>
        {c.items.map((u) => {
          const page = getIndustry(u.slug)?.landing ? `/for/${u.slug}` : null
          return (
            <TabsContent key={u.slug} value={u.slug}>
              <div className={cn(CARD, "grid gap-6 p-5 sm:p-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10")}>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-bold text-mk-muted">الحملة</p>
                    <ExampleBadge />
                  </div>
                  <Field icon={<Briefcase />} label={L.sells} value={u.sells} />
                  <Field icon={<Target />} label={L.targets} value={u.targets} />
                  <Field icon={<MapPin />} label={L.area} value={u.area} />
                </div>
                <div className="flex flex-col">
                  <div className="space-y-5">
                    <Point icon={<Inbox />} label={L.gets}>
                      {u.gets}
                    </Point>
                    <Point icon={<Flag />} label={L.startsWith}>
                      {u.startsWith}
                    </Point>
                    <Point icon={<HelpCircle />} label={L.why} muted>
                      {u.why}
                    </Point>
                  </div>
                  <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3 lg:mt-auto lg:pt-8">
                    <Link href={startHref(u)} data-cta="use-case" className={cn(BTN_PRIMARY, "h-12 px-6 text-[0.9375rem]")}>
                      {c.cta(u.tab)} <ArrowLeft className="h-4 w-4" aria-hidden />
                    </Link>
                    {page ? (
                      <Link href={page} className="text-sm font-semibold text-mk-pink-ink underline-offset-4 hover:underline">
                        {c.page}
                      </Link>
                    ) : null}
                  </div>
                </div>
              </div>
            </TabsContent>
          )
        })}
      </Tabs>
    </MkSection>
  )
}
