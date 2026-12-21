"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useMemo, useState, type ReactNode } from "react"
import useSWR from "swr"
import { signOut } from "next-auth/react"
import { Bell, ChevronDown, ChevronLeft, ChevronRight, Coins, Globe, HelpCircle, Home, Keyboard, LifeBuoy, LogOut, Menu, Plus, Search, Settings, Shield, Sparkles, X } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { cn } from "@/lib/utils"
import { PAYMENT } from "@/content/copy"
import { ADMIN_NAV, CREATE_ITEMS, NEW_CAMPAIGN_HREF, USER_NAV, type NavGroup, type NavLink } from "./nav"

export interface ShellUser {
  name: string | null
  email: string
  role: "CLIENT" | "OPERATOR" | "ADMIN"
}

const ROLE_LABEL: Record<ShellUser["role"], string> = { CLIENT: "حساب شخصي", OPERATOR: "دعم فني", ADMIN: "مدير النظام" }
const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
const W_FULL = "w-[15.5rem]"
const W_MINI = "w-[4.25rem]"
const row = "flex h-9 w-full items-center gap-3 rounded-lg px-2.5 text-sm text-foreground/80 transition-colors hover:bg-white/[0.05] hover:text-foreground"
const iconBtn = "flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground"

interface Notice {
  id: string
  title: string
  body: string
  link?: string | null
  readAt?: string | null
  createdAt: string
}

interface Overview {
  pendingPayments: number
  needsInfoPayments: number
  failedJobs7d: number
  openContacts: number
  mergeCandidates: number
}

interface WalletLite {
  availableCredits: number
  reservedCredits: number
  trialRemaining: number
  aiAvailable?: number
  /** Open payment order (awaiting transfer / under review / needs info). */
  openOrder?: { id: string; reference: string; status: string } | null
}

function initials(u: ShellUser) {
  const src = (u.name || u.email).trim()
  const parts = src.split(/\s+/).filter(Boolean)
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : src.slice(0, 2)).toUpperCase()
}

/** Wraps an element with a side tooltip when the sidebar is collapsed. */
function Tip({ show, label, children }: { show: boolean; label: ReactNode; children: ReactNode }) {
  if (!show) return <>{children}</>
  return (
    <Tooltip delayDuration={80}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="left" sideOffset={10} className="rounded-lg px-3 py-2 text-[0.8125rem] font-medium shadow-[0_10px_30px_-10px_rgba(0,0,0,0.7)]">
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

/**
 * Workspace shell: an icon rail (tooltips on hover) that expands OVER the
 * page — content never shifts. Expanded closes on outside click, Esc or
 * navigation. Primary "new campaign" action, nav and a balance card that is
 * the single link to credits & billing. Pages own their headers.
 */
export function AppShell({ variant, user, children }: { variant: "user" | "admin"; user: ShellUser; children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(true)
  const home = variant === "admin" ? "/admin" : "/dashboard"

  const { data: wallet } = useSWR<WalletLite>(variant === "user" ? "/api/wallet" : null, fetcher, { refreshInterval: 60_000 })
  const { data: notes, mutate: mutateNotes } = useSWR<{ items: Notice[]; unread: number }>(variant === "user" ? "/api/notifications" : null, fetcher, { refreshInterval: 60_000 })
  const { data: overview } = useSWR<Overview>(variant === "admin" ? "/api/admin/overview" : null, fetcher, { refreshInterval: 60_000 })

  const { data: dc } = useSWR<{ access: { state: string } | null }>(variant === "user" ? "/api/data-center/access" : null, fetcher, { revalidateOnFocus: false })
  const groups = useMemo(() => {
    const all = variant === "admin" ? ADMIN_NAV : USER_NAV
    const has = { dataCenter: !!dc?.access }
    return all.map((g) => ({ ...g, items: g.items.filter((i) => !i.requires || has[i.requires]) }))
  }, [variant, dc])

  const badges = { pendingPayments: overview?.pendingPayments ?? 0, unread: notes?.unread ?? 0 }

  useEffect(() => {
    setMobileOpen(false)
    setCollapsed(true)
  }, [pathname])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCollapsed(true)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault()
        toggleCollapsed()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  function toggleCollapsed() {
    setCollapsed((c) => !c)
  }

  const isActive = (i: NavLink) => {
    const base = i.href.split("?")[0]
    if (i.exact) return pathname === base
    return [base, ...(i.alsoActive ?? [])].some((p) => pathname === p || pathname.startsWith(`${p}/`))
  }

  const go = (href: string) => {
    setPaletteOpen(false)
    router.push(href)
  }

  const markAllRead = async () => {
    await fetch("/api/notifications/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })
    void mutateNotes()
  }

  const renderSidebar = (mini: boolean) => (
    <div className="flex h-full flex-col">
      {/* Brand + workspace */}
      <div className={cn("flex h-14 shrink-0 items-center gap-1.5 border-b border-border/70", mini ? "justify-center px-2" : "pl-2 pr-3.5")}>
        {mini ? (
          <Tip show label="الرئيسية">
            <Link href={home} className={cn("flex h-9 w-9 items-center justify-center rounded-xl bg-card shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_2px_6px_rgba(0,0,0,0.4)]", focus)} aria-label="الرئيسية">
              <Logo href={null} size="xs" showWordmark={false} />
            </Link>
          </Tip>
        ) : (
          <>
            <Logo href={home} size="sm" />
            <span className="flex-1" />
            <NotificationsMenu variant={variant} notes={notes} overview={overview} onReadAll={markAllRead} />
          </>
        )}
      </div>

      <div className={cn("flex min-h-0 flex-1 flex-col pb-3 pt-4", mini ? "items-center px-2" : "px-3")}>
        {/* Primary action + search */}
        <div className={cn("mb-5 space-y-2", mini ? "flex flex-col items-center" : "")}>
          {variant === "user" ? (
            <Tip show={mini} label="حملة جديدة">
              <Link
                href={NEW_CAMPAIGN_HREF}
                className={cn(
                  "flex items-center gap-2 rounded-lg bg-cta font-semibold text-white shadow-[0_6px_16px_-8px_rgba(59,103,214,0.6)] transition-colors hover:bg-cta-hover",
                  mini ? "h-9 w-9 justify-center" : "h-10 w-full px-3 text-sm",
                  focus,
                )}
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden />
                {mini ? <span className="sr-only">حملة جديدة</span> : <span className="flex-1 text-start">حملة جديدة</span>}
                {!mini ? <Sparkles className="h-4 w-4 text-[#f9a8d4]" aria-hidden /> : null}
              </Link>
            </Tip>
          ) : null}
          <Tip show={mini} label={<span>بحث سريع <span dir="ltr" className="opacity-70">Ctrl K</span></span>}>
            <button onClick={() => setPaletteOpen(true)} className={cn(mini ? iconBtn : row, focus)}>
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              {mini ? <span className="sr-only">بحث</span> : <span className="flex-1 text-start">بحث سريع</span>}
              {!mini ? (
                <kbd className="rounded-[0.3rem] border border-border bg-card px-1.5 font-sans text-[0.6875rem] leading-5 text-muted-foreground" dir="ltr">
                  Ctrl K
                </kbd>
              ) : null}
            </button>
          </Tip>
        </div>

        <nav aria-label="القائمة الرئيسية" className={cn("flex-1 space-y-5", mini && "flex flex-col items-center")}>
          {groups.map((g: NavGroup, gi) => (
            <div key={gi} className={cn(mini && "flex flex-col items-center")}>
              {g.title && !mini ? <p className="mb-2 px-2.5 text-xs font-semibold text-muted-foreground">{g.title}</p> : null}
              {g.title && mini && gi > 0 ? <div aria-hidden className="mb-4 h-px w-7 bg-border" /> : null}
              <ul className="space-y-1">
                {g.items.map((i) => {
                  const active = isActive(i)
                  const badge = i.badgeKey ? badges[i.badgeKey] : 0
                  return (
                    <li key={i.href}>
                      <Tip
                        show={mini}
                        label={
                          <span className="flex items-center gap-2">
                            {i.label}
                            {badge > 0 ? <span className="rounded-full bg-brand-magenta px-1.5 text-[0.6875rem] font-semibold text-mint-foreground tabular-nums">{badge}</span> : null}
                          </span>
                        }
                      >
                        <Link
                          href={i.href}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "group relative flex h-9 items-center gap-3 rounded-lg text-sm transition-colors",
                            mini ? "w-9 justify-center" : "px-2.5",
                            active ? "bg-white/[0.07] font-semibold text-foreground shadow-[inset_0_0_0_1px_rgba(255,255,255,0.07)]" : "text-foreground/80 hover:bg-white/[0.05] hover:text-foreground",
                            focus,
                          )}
                        >
                          {active && !mini ? <span aria-hidden className="absolute -right-3 top-1.5 h-6 w-1 rounded-l-full bg-link" /> : null}
                          <i.icon className={cn("h-4 w-4 shrink-0", active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground")} aria-hidden />
                          {mini ? <span className="sr-only">{i.label}</span> : <span className="flex-1 truncate">{i.label}</span>}
                          {badge > 0 ? (
                            mini ? (
                              <span aria-label={`${badge}`} className="absolute left-1.5 top-1.5 h-2 w-2 rounded-full bg-brand-magenta ring-2 ring-sidebar" />
                            ) : (
                              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-mint/10 px-1.5 text-xs font-semibold text-mint-ink tabular-nums">{badge}</span>
                            )
                          ) : null}
                        </Link>
                      </Tip>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Balance meter */}
        {variant === "user" ? (
          mini ? (
            <Tip
              show
              label={
                <span className="block space-y-0.5">
                  <span className="block">{wallet ? formatNumber(wallet.availableCredits) : "—"} كريدت</span>
                  {wallet?.aiAvailable ? <span className="block opacity-80">{formatNumber(wallet.aiAvailable)} تحليل AI</span> : null}
                  {wallet?.openOrder ? <span className="block text-amber-200">{PAYMENT.openOrder[wallet.openOrder.status]}</span> : null}
                </span>
              }
            >
              <Link href="/dashboard/credits" className={cn(iconBtn, "relative mt-4 bg-card shadow-[0_0_0_1px_rgba(255,255,255,0.08)]", isActive({ href: "/dashboard/credits", label: "", icon: Coins, alsoActive: ["/dashboard/billing"] }) && "ring-2 ring-link/70", focus)} aria-label="رصيدك والباقات">
                <Coins className="h-4 w-4 text-orange-300" aria-hidden />
                {wallet?.openOrder ? <span aria-hidden className="absolute -end-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-sidebar" /> : null}
              </Link>
            </Tip>
          ) : (
            <Link
              href="/dashboard/credits"
              className={cn(
                "card-sheen relative isolate mt-4 block overflow-hidden rounded-xl border bg-card px-3.5 py-3 transition-colors hover:border-[#3A4E80]",
                isActive({ href: "/dashboard/credits", label: "", icon: Coins, alsoActive: ["/dashboard/billing"] }) ? "border-link/60" : "border-border",
                focus,
              )}
            >
              <div aria-hidden className="glow-pastel pointer-events-none absolute inset-0 -z-10 opacity-90" />
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[0.8125rem] font-medium text-muted-foreground">
                  <Coins className="h-4 w-4 text-orange-300" aria-hidden /> رصيدك والباقات
                </span>
                <span className="rounded-md bg-cta px-2 py-0.5 text-xs font-semibold text-white">اشحن</span>
              </div>
              <p className="mt-2 text-xl font-bold leading-tight text-foreground tabular-nums">
                {wallet ? formatNumber(wallet.availableCredits) : "—"} <span className="text-sm font-medium text-muted-foreground">كريدت</span>
              </p>
              <div className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                {wallet?.aiAvailable ? (
                  <p className="flex items-center gap-1 tabular-nums text-mint-ink">
                    <Sparkles className="h-3 w-3" aria-hidden /> {formatNumber(wallet.aiAvailable)} تحليل ذكاء اصطناعي
                  </p>
                ) : null}
                {wallet && wallet.reservedCredits > 0 ? <p className="tabular-nums">{formatNumber(wallet.reservedCredits)} محجوز لحملة شغالة</p> : null}
                {wallet && wallet.trialRemaining > 0 ? <p className="text-emerald-300 tabular-nums">+ {formatNumber(wallet.trialRemaining)} معاينة مجانية</p> : null}
              </div>
            </Link>
          )
        ) : null}
        {/* Payment status is always one click away (spec §11). */}
        {variant === "user" && !mini && wallet?.openOrder ? (
          <Link
            href={`/dashboard/billing/${wallet.openOrder.id}`}
            className={cn("mt-2 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/15", focus)}
          >
            <span aria-hidden className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-amber-500 motion-reduce:animate-none" />
            <span className="min-w-0 flex-1 truncate">{PAYMENT.openOrder[wallet.openOrder.status]}</span>
            <span dir="ltr" className="font-mono text-[0.6875rem] font-medium opacity-70">{wallet.openOrder.reference}</span>
          </Link>
        ) : null}

        {/* Footer */}
        <div className={cn("mt-4 space-y-1 border-t border-border/70 pt-3", mini && "flex w-full flex-col items-center")}>
          {mini ? <NotificationsMenu variant={variant} notes={notes} overview={overview} onReadAll={markAllRead} mini /> : null}
          <HelpMenu mini={mini} onPalette={() => setPaletteOpen(true)} onGo={go} />
          <WorkspaceMenu user={user} variant={variant} mini={mini} onGo={go} />
          <Tip show={mini} label="وسّع القائمة">
            <button onClick={toggleCollapsed} aria-label={mini ? "وسّع القائمة" : "صغّر القائمة"} className={cn("hidden lg:flex", mini ? iconBtn : row, focus)}>
              {mini ? <ChevronLeft className="h-4 w-4" aria-hidden /> : <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />}
              {!mini ? (
                <>
                  <span className="flex-1 text-start">صغّر القائمة</span>
                  <kbd className="rounded-[0.3rem] border border-border bg-card px-1.5 font-sans text-[0.6875rem] leading-5 text-muted-foreground" dir="ltr">
                    Ctrl \
                  </kbd>
                </>
              ) : null}
            </button>
          </Tip>
        </div>
      </div>
    </div>
  )

  const paletteItems = useMemo(() => groups.flatMap((g) => g.items), [groups])

  return (
    <div className="app-canvas min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:right-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-cta focus:px-3 focus:py-1.5 focus:text-sm focus:text-white">
        تخطي للمحتوى
      </a>

      {/* Desktop sidebar: expands over the page (content keeps the rail's width) */}
      {!collapsed ? <div aria-hidden className="fixed inset-0 z-30 hidden bg-black/40 backdrop-blur-[1px] lg:block" onClick={() => setCollapsed(true)} /> : null}
      <aside
        className={cn(
          "group/side fixed inset-y-0 right-0 z-40 hidden overflow-hidden border-l border-sidebar-border bg-sidebar transition-[width,box-shadow] duration-200 ease-out lg:block",
          collapsed ? W_MINI : cn(W_FULL, "shadow-[-24px_0_48px_-24px_rgba(0,0,0,0.8)]"),
        )}
      >
        {renderSidebar(collapsed)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="القائمة">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 right-0 w-[17.5rem] border-l border-sidebar-border bg-sidebar shadow-2xl">
            <button onClick={() => setMobileOpen(false)} aria-label="اقفل القائمة" className={cn("absolute -left-11 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-lg bg-card text-foreground shadow-md", focus)}>
              <X className="h-4 w-4" />
            </button>
            {renderSidebar(false)}
          </div>
        </div>
      ) : null}

      <div className="lg:pr-[4.25rem]">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-card/95 px-3 backdrop-blur lg:hidden">
          <button onClick={() => setMobileOpen(true)} aria-label="افتح القائمة" className={cn("flex h-9 w-9 items-center justify-center rounded-lg text-foreground hover:bg-white/[0.06]", focus)}>
            <Menu className="h-5 w-5" />
          </button>
          <Logo href={home} size="xs" />
          <div className="mr-auto flex items-center gap-1">
            <button onClick={() => setPaletteOpen(true)} aria-label="بحث" className={cn("flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-white/[0.06]", focus)}>
              <Search className="h-[1.125rem] w-[1.125rem]" />
            </button>
            {variant === "user" ? (
              <Link href={NEW_CAMPAIGN_HREF} aria-label="حملة جديدة" className={cn("flex h-9 items-center gap-1 rounded-lg bg-cta px-3 text-sm font-semibold text-white hover:bg-cta-hover", focus)}>
                <Plus className="h-4 w-4" aria-hidden /> حملة
              </Link>
            ) : null}
          </div>
        </header>

        <main id="main" className="min-w-0">
          {children}
        </main>
      </div>

      <CommandDialog open={paletteOpen} onOpenChange={setPaletteOpen} title="بحث سريع" description="انتقل لأي صفحة أو نفّذ إجراء سريع">
        <CommandInput placeholder="اكتب اسم صفحة أو إجراء…" />
        <CommandList>
          <CommandEmpty>مفيش نتايج.</CommandEmpty>
          {variant === "user" ? (
            <CommandGroup heading="إنشاء">
              {CREATE_ITEMS.map((c) => (
                <CommandItem key={c.href} onSelect={() => go(c.href)}>
                  <c.icon /> {c.label}
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}
          <CommandGroup heading="الصفحات">
            {paletteItems.map((i) => (
              <CommandItem key={i.href} onSelect={() => go(i.href)}>
                <i.icon /> {i.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </div>
  )
}

function WorkspaceMenu({ user, variant, mini, onGo }: { user: ShellUser; variant: "user" | "admin"; mini: boolean; onGo: (href: string) => void }) {
  const staff = user.role === "ADMIN" || user.role === "OPERATOR"
  return (
    <DropdownMenu>
      <Tip show={mini} label={user.name || user.email}>
        <DropdownMenuTrigger className={cn("flex min-w-0 items-center gap-2.5 rounded-lg text-right hover:bg-white/[0.05]", mini ? "h-9 w-9 justify-center" : "h-11 w-full px-2", focus)} aria-label="حسابك">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cta/20 text-xs font-bold text-link-ink ring-1 ring-inset ring-cta/30">{initials(user)}</span>
          {!mini ? (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">{variant === "admin" ? "إدارة جوميكسو" : user.name || user.email}</span>
                <span className="block truncate text-xs text-muted-foreground">{ROLE_LABEL[user.role]}</span>
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </>
          ) : null}
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent side="top" align="start" className="w-64">
        <div className="flex items-center gap-2.5 px-2 py-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cta/20 text-xs font-semibold text-link-ink ring-1 ring-inset ring-cta/30">{initials(user)}</span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-foreground">{user.name || user.email}</span>
            <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
          </span>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => onGo("/dashboard/settings")}>
          <Settings /> الإعدادات
        </DropdownMenuItem>
        {staff ? (
          variant === "admin" ? (
            <DropdownMenuItem onSelect={() => onGo("/dashboard")}>
              <Home /> مساحة المستخدم
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={() => onGo("/admin")}>
              <Shield /> لوحة الإدارة
            </DropdownMenuItem>
          )
        ) : null}
        <DropdownMenuItem onSelect={() => onGo("/")}>
          <Globe /> الموقع الرئيسي
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => signOut({ callbackUrl: "/" })}>
          <LogOut /> تسجيل خروج
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function HelpMenu({ mini, onPalette, onGo }: { mini: boolean; onPalette: () => void; onGo: (href: string) => void }) {
  return (
    <DropdownMenu>
      <Tip show={mini} label="المساعدة">
        <DropdownMenuTrigger className={cn(mini ? iconBtn : row, focus)}>
          <HelpCircle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          {mini ? <span className="sr-only">المساعدة</span> : <span className="flex-1 text-start">المساعدة</span>}
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent side="top" align="start" className="w-60">
        <DropdownMenuItem onSelect={onPalette}>
          <Keyboard /> بحث سريع
          <kbd className="mr-auto rounded-[0.25rem] border border-border px-1 font-sans text-[0.625rem] text-muted-foreground" dir="ltr">
            Ctrl K
          </kbd>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onGo("/contact?topic=SUPPORT")}>
          <LifeBuoy /> تواصل مع الدعم
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function NotificationsMenu({ variant, notes, overview, onReadAll, mini = false }: { variant: "user" | "admin"; notes?: { items: Notice[]; unread: number }; overview?: Overview; onReadAll: () => void; mini?: boolean }) {
  const router = useRouter()
  const adminItems = overview
    ? [
        { n: overview.pendingPayments, label: "طلب دفع مستني مراجعة", href: "/admin/payments" },
        { n: overview.needsInfoPayments, label: "طلب مستني معلومات من العميل", href: "/admin/payments?status=NEEDS_INFO" },
        { n: overview.openContacts, label: "رسالة تواصل مفتوحة", href: "/admin/privacy" },
        { n: overview.mergeCandidates, label: "تطابق محتاج مراجعة", href: "/admin/data" },
        { n: overview.failedJobs7d, label: "بحث فشل آخر 7 أيام", href: "/admin/jobs?status=FAILED" },
      ].filter((x) => x.n > 0)
    : []
  const count = variant === "admin" ? adminItems.reduce((s, x) => s + x.n, 0) : notes?.unread ?? 0

  return (
    <DropdownMenu>
      <Tip show={mini} label={count ? `الإشعارات (${count} جديد)` : "الإشعارات"}>
        <DropdownMenuTrigger className={cn("relative shrink-0", mini ? iconBtn : "flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-white/[0.05] hover:text-foreground", focus)} aria-label={count ? `الإشعارات (${count} جديد)` : "الإشعارات"}>
          <Bell className="h-4 w-4" />
          {count > 0 ? <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand-magenta ring-2 ring-sidebar" /> : null}
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="start" className="w-[22rem] p-0">
        <div className="flex h-11 items-center justify-between border-b border-border px-3">
          <p className="text-sm font-semibold text-foreground">{variant === "admin" ? "محتاج انتباهك" : "الإشعارات"}</p>
          {variant === "user" && count > 0 ? (
            <button onClick={onReadAll} className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline">
              اعتبرها اتقرت
            </button>
          ) : null}
        </div>
        <div className="p-1">
          {variant === "admin" ? (
            adminItems.length ? (
              adminItems.map((x) => (
                <DropdownMenuItem key={x.href} onSelect={() => router.push(x.href)} className="py-2">
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-mint/10 px-1.5 text-[0.6875rem] font-semibold text-mint-ink tabular-nums">{x.n}</span>
                  <span className="text-sm text-foreground">{x.label}</span>
                </DropdownMenuItem>
              ))
            ) : (
              <p className="px-3 py-8 text-center text-sm text-muted-foreground">كل حاجة تمام — مفيش حاجة مستنياك.</p>
            )
          ) : notes?.items?.length ? (
            <div className="max-h-[24rem] overflow-y-auto">
              {notes.items.slice(0, 8).map((n) => (
                <DropdownMenuItem key={n.id} onSelect={() => n.link && router.push(n.link)} className="flex-col items-start gap-0.5 py-2">
                  <span className="flex w-full items-center gap-2">
                    {!n.readAt ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-magenta" aria-label="جديد" /> : null}
                    <span className="truncate text-sm font-medium text-foreground">{n.title}</span>
                  </span>
                  <span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span>
                  <span className="text-[0.6875rem] text-muted-foreground">{formatDate(n.createdAt)}</span>
                </DropdownMenuItem>
              ))}
            </div>
          ) : (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">مفيش إشعارات لسه.</p>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
