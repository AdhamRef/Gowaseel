"use client"

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import {
  Building2, Car, Check, CopyX, Cpu, Download, Dumbbell, Factory, GraduationCap, Hammer, HeartPulse, Landmark, MapPin, Megaphone,
  MessageCircle, Pause, Phone, Plane, Play, Scissors, Store, Target, Truck, UtensilsCrossed, Wrench, type LucideIcon,
} from "lucide-react"
import { HOME } from "@/content/copy"
import { Guilloche } from "@/components/brand/guilloche"
import { cn } from "@/components/public/cn"
import { useBrief, type PickerOptions } from "./brief"
import { NEUTRAL_ROWS, NEUTRAL_STATUS, type NeutralStatus } from "./demo-data"

const F = HOME.hero.figure

/** Icon per taxonomy group (CATEGORY_GROUPS keys); anything else falls back to a shop. */
const GROUP_ICON: Record<string, LucideIcon> = {
  food: UtensilsCrossed, health: HeartPulse, beauty: Scissors, fitness: Dumbbell, education: GraduationCap, professional: Building2,
  tech: Cpu, marketing: Megaphone, realestate: Hammer, industry: Factory, auto: Car, transport: Truck, travel: Plane, home: Wrench, finance: Landmark,
}
const TINTS = ["bg-accent text-primary", "bg-teal-soft text-teal-ink", "bg-warning-soft text-warning-ink", "bg-success-soft text-success-ink", "bg-secondary text-foreground"]
const PILL: Record<NeutralStatus, string> = {
  NEW: "bg-secondary text-muted-foreground",
  CONTACTED: "bg-teal-soft text-teal-ink",
  INTERESTED: "bg-success-soft text-success-ink",
}
const STATUSES = Object.keys(NEUTRAL_STATUS) as NeutralStatus[]
/** Before a pick, each row wears a different trade's icon: «any field», without naming one. */
const ANY_ICONS = [Store, HeartPulse, Factory, GraduationCap, Building2]
/** How long each scene stays while the story plays. */
const SCENE_MS = [3200, 4200, 5000]

function Pill({ status }: { status: NeutralStatus }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold leading-6 transition-colors duration-[var(--dur-4)]", PILL[status])}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {NEUTRAL_STATUS[status].label}
    </span>
  )
}

/**
 * The hero's showpiece: the visitor's own list, built in front of them in three
 * scenes on a deep-blue stage: pick → the list assembles (the duplicate is
 * dropped) → one client is opened and moved along. Everything mirrors the brief
 * bar; until a pick, it names no type or area. Rows are never an invented business name, with
 * pre-masked phones, under the «مثال توضيحي — مش بيانات حقيقية» caption.
 *
 * Motion: plays only while on screen, has a pause button, and any tab takes over
 * from autoplay. With reduced motion nothing plays; the tabs still switch.
 * The server renders scene 2 of 3 (the full list), so there's no empty state.
 */
export function HeroFigure({ options, canExport }: { options: PickerOptions; canExport: boolean }) {
  const { type, gov } = useBrief()
  const { picked, icon: Icon } = useMemo<{ picked: { key: string; ar: string; one: string } | null; icon: LucideIcon }>(() => {
    const all = options.groups.flatMap((g) => g.options.map((o) => ({ ...o, group: g.key ?? "" })))
    const o = all.find((x) => x.key === type)
    return o ? { picked: o, icon: GROUP_ICON[o.group] ?? Store } : { picked: null, icon: Target }
  }, [options, type])
  const g = options.govs.find((x) => x.key === gov) ?? null
  const rowIcon = (i: number) => (picked ? Icon : ANY_ICONS[i % ANY_ICONS.length])
  const pickId = `${type}|${gov}`

  const [scene, setScene] = useState(1)
  const [beat, setBeat] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [visible, setVisible] = useState(true)
  const root = useRef<HTMLElement>(null)

  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.15 })
    if (root.current) io.observe(root.current)
    return () => io.disconnect()
  }, [])
  // A pick replays the assembly with the visitor's own type and area.
  useEffect(() => {
    if (type || gov) setScene(1)
  }, [type, gov])
  const running = playing && visible
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => {
      // Phones skip the pick scene while autoplaying: it sits right under the real picker and looks like a second one.
      const first = window.matchMedia("(max-width: 639px)").matches ? 1 : 0
      setScene((s) => (s === 2 ? first : s + 1))
    }, SCENE_MS[scene])
    return () => clearTimeout(t)
  }, [running, scene, type, gov])
  // Scene 3: new → contacted → interested, as the buyer marks it.
  useEffect(() => {
    if (scene !== 2) return setBeat(0)
    // Reduced motion: show the end state, nothing changes by itself.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setBeat(2)
    const a = setTimeout(() => setBeat(1), 1300)
    const b = setTimeout(() => setBeat(2), 3000)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [scene])

  // Most governorates have one place in the taxonomy: number the rows so they never look identical.
  const name = (i: number) => {
    const one = picked?.one ?? F.neutral.one
    if (!g) return `${one} ${i + 1}`
    const place = g.places[i % g.places.length]
    return picked && g.places.length >= NEUTRAL_ROWS.length ? `${one} · ${place}` : `${one} ${i + 1} · ${place}`
  }
  const openStatus = STATUSES[beat]
  const OpenIcon = rowIcon(1)

  return (
    <figure ref={root} aria-label={F.label} className="relative min-w-0 lg:-me-10 xl:-me-20">
      <div className="hero-stage relative isolate h-[24.5rem] rounded-3xl shadow-xl sm:h-[34rem] lg:h-[38rem]" data-scene={scene}>
        {/* Only the backdrop is clipped, so the floating cards can break out of the frame. */}
        <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden rounded-3xl">
          <Guilloche className="absolute -end-32 -top-40 size-[44rem] text-white/[0.13]" />
          <div className="hero-dots absolute inset-0" />
        </div>

        <div aria-hidden className="absolute inset-x-4 top-5 [perspective:1500px] sm:inset-x-8 sm:top-9 lg:inset-x-10">
          <div className="hero-tilt relative">
            {/* Two sheets behind the list: more lists where this came from. */}
            <div className="absolute inset-x-10 -top-4 h-24 rounded-2xl bg-white/20" />
            <div className="absolute inset-x-5 -top-2 h-24 rounded-2xl bg-white/35" />

            <div className="relative overflow-hidden rounded-2xl bg-card text-card-foreground shadow-xl ring-1 ring-white/60">
              <div className="flex items-center gap-3 border-b px-4 py-3 sm:px-5 sm:py-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-primary">
                  <Icon className="size-5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-base font-bold leading-7">
                    {picked?.ar ?? F.neutral.title}
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className={cn("size-2 rounded-full", scene === 0 ? "bg-warning" : "bg-success")} />
                    {scene === 1 ? (
                      <span key={pickId} className="grid [&>*]:[grid-area:1/1]">
                        <span className="hero-out opacity-0">{F.gathering}</span>
                        <span className="hero-in">{F.state[1]}</span>
                      </span>
                    ) : (
                      F.state[scene]
                    )}
                  </span>
                </span>
                <span className="inline-flex h-9 max-w-[45%] shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-foreground">
                  <MapPin className="size-4 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">{g?.ar ?? F.neutral.area}</span>
                </span>
                {canExport ? (
                  <span className="hidden h-9 items-center gap-1.5 rounded-lg border border-border-strong px-3 text-xs font-semibold sm:inline-flex">
                    <Download className="size-4" strokeWidth={1.75} />
                    Excel
                  </span>
                ) : null}
              </div>
              <span className="block h-1 bg-secondary">
                <span key={`${scene === 0}|${pickId}`} className={cn("block h-full rounded-e-full bg-gradient-to-l from-primary to-teal", scene === 0 ? "w-[6%]" : "hero-fill")} />
              </span>

              <ul key={`${pickId}|${scene === 0}`}>
                {NEUTRAL_ROWS.map((r, i) => {
                  const RowIcon = rowIcon(i)
                  return (
                  <li key={r.id} className={cn(i > 2 && "max-sm:hidden")}>
                    {i === 2 && scene === 1 ? (
                      <div className="hero-dup overflow-hidden">
                        <div className="flex items-center gap-3 border-b bg-warning-soft px-4 py-3 text-warning-ink sm:px-5">
                          <CopyX className="size-5 shrink-0" strokeWidth={1.75} />
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold line-through decoration-1">{name(0)}</span>
                          <span className="shrink-0 text-xs font-semibold">{F.duplicate}</span>
                        </div>
                      </div>
                    ) : null}
                    {scene === 0 ? (
                      <div className="flex items-center gap-3 border-b px-4 py-3 sm:px-5">
                        <span className="hero-skel size-10 rounded-xl" />
                        <span className="flex-1 space-y-2">
                          <span className="hero-skel block h-3 rounded-full" style={{ width: `${62 - i * 7}%` }} />
                          <span className="hero-skel block h-2.5 w-1/4 rounded-full" />
                        </span>
                        <span className="hero-skel h-6 w-16 rounded-full" />
                      </div>
                    ) : (
                      <div
                        style={{ "--row-i": i * 2.4 } as CSSProperties}
                        className={cn("hero-row flex items-center gap-3 border-b px-4 py-2.5 transition-colors sm:px-5", scene === 2 && i === 1 && "bg-accent")}
                      >
                        <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", TINTS[i % TINTS.length])}>
                          <RowIcon className="size-[1.125rem]" strokeWidth={1.75} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold leading-6">{name(i)}</span>
                          <bdi dir="ltr" className="num block text-xs leading-5 text-muted-foreground rtl:text-right">
                            {r.phone}
                          </bdi>
                        </span>
                        <Pill status={i === 1 && scene === 2 ? openStatus : "NEW"} />
                        <span className="hidden gap-1.5 sm:flex">
                          {[Phone, MessageCircle].map((I, n) => (
                            <span key={n} className="grid size-8 place-items-center rounded-lg border text-primary">
                              <I className="size-4" strokeWidth={1.75} />
                            </span>
                          ))}
                        </span>
                      </div>
                    )}
                  </li>
                  )
                })}
              </ul>
            </div>
          </div>
        </div>

        {/* Foreground: one floating piece per scene. */}
        {scene === 0 ? (
          <div aria-hidden className="hero-pop absolute inset-x-8 bottom-20 rounded-2xl bg-card p-4 shadow-xl sm:inset-x-auto sm:bottom-36 sm:start-10 sm:w-80 lg:-start-7 sm:p-5">
            <p className="font-display text-base font-bold">{F.ask}</p>
            {[{ I: Target, k: HOME.hero.picker.type, v: picked?.ar ?? F.neutral.type }, { I: MapPin, k: HOME.hero.picker.gov, v: g?.ar ?? F.neutral.gov }].map(({ I, k, v }, i) => (
              <p key={k} className="hero-pick mt-2.5 flex items-center gap-3 rounded-xl border border-primary/25 bg-accent px-3 py-2" style={{ "--row-i": i } as CSSProperties}>
                <I className="size-5 shrink-0 text-primary" strokeWidth={1.75} />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs leading-5 text-muted-foreground">{k}</span>
                  <span className="block truncate text-sm font-bold leading-6">{v}</span>
                </span>
                <span className="hero-tick grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
              </p>
            ))}
          </div>
        ) : null}
        {scene === 1 ? (
          <p aria-hidden className="hero-pop hero-late absolute bottom-[4.75rem] start-6 flex items-center gap-2.5 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-ink-foreground shadow-xl ring-1 ring-white/15 sm:bottom-24 sm:start-10 lg:-start-7">
            <span className="grid size-6 place-items-center rounded-full bg-success">
              <Check className="size-3.5" strokeWidth={3} />
            </span>
            {F.dropped}
          </p>
        ) : null}
        {scene === 2 ? (
          <div aria-hidden className="hero-pop absolute -inset-x-1.5 bottom-20 rounded-2xl bg-card p-4 shadow-xl sm:inset-x-auto sm:bottom-24 sm:end-6 sm:w-[23rem] sm:p-5 lg:-end-7">
            <div className="flex items-center gap-3">
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", TINTS[1])}>
                <OpenIcon className="size-5" strokeWidth={1.75} />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-display text-base font-bold leading-7">{name(1)}</span>
                <span className="block truncate text-xs text-muted-foreground">{F.source}</span>
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-sm font-semibold">
              <span className="flex h-11 items-center justify-center gap-1.5 rounded-lg bg-primary text-primary-foreground shadow-primary">
                <Phone className="size-4" />
                {F.call}
              </span>
              <span className="flex h-11 items-center justify-center gap-1.5 rounded-lg bg-success-soft text-success-ink">
                <MessageCircle className="size-4" />
                {F.whatsapp}
              </span>
              <span className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-border-strong">
                <MapPin className="size-4" />
                {F.map}
              </span>
            </div>
            <div className="relative mt-3 grid grid-cols-3 rounded-xl bg-secondary p-1 text-center text-sm font-semibold leading-9">
              <span className={cn("absolute inset-y-1 start-1 w-[calc((100%-0.5rem)/3)] rounded-lg bg-card shadow-sm transition-transform duration-[var(--dur-5)] ease-out motion-reduce:transition-none", beat === 1 && "rtl:-translate-x-full", beat === 2 && "rtl:-translate-x-[200%]")} />
              {STATUSES.map((s, i) => (
                <span key={s} className={cn("relative transition-colors", i === beat ? PILL[s].split(" ")[1] : "text-muted-foreground")}>
                  {NEUTRAL_STATUS[s].label}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {/* The story's controls: three steps + pause. */}
        <div className="absolute inset-x-3 bottom-3 flex items-center gap-1 rounded-2xl bg-ink/90 p-1.5 text-ink-foreground ring-1 ring-white/15 sm:inset-x-6 sm:bottom-5">
          {F.steps.map((s, i) => (
            <button
              key={s}
              type="button"
              aria-pressed={scene === i}
              onClick={() => {
                setPlaying(false)
                setScene(i)
              }}
              className={cn(
                "relative h-11 min-w-0 flex-1 overflow-hidden rounded-xl px-1 text-xs font-semibold transition-colors focus-visible:outline-white sm:text-sm",
                scene === i ? "bg-white/15 text-white" : "text-ink-muted hover:bg-white/10 hover:text-white",
              )}
            >
              {s}
              {scene === i ? (
                <span key={`${type}|${gov}|${running}`} aria-hidden className={cn("absolute inset-x-3 bottom-1 h-0.5 rounded-full bg-white", running && "hero-timer")} style={{ "--ms": `${SCENE_MS[i]}ms` } as CSSProperties} />
              ) : null}
            </button>
          ))}
          <button
            type="button"
            aria-label={playing ? F.pause : F.play}
            onClick={() => setPlaying((p) => !p)}
            className="grid size-11 shrink-0 place-items-center rounded-xl text-white transition-colors hover:bg-white/10 focus-visible:outline-white"
          >
            {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          </button>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-meta text-subtle-foreground">{F.caption}</figcaption>
    </figure>
  )
}
