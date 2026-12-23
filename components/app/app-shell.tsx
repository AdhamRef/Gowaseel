"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useMemo, useState, type ReactNode } from "react"
import useSWR from "swr"
import { signOut } from "next-auth/react"
import { Bell, ChevronsUpDown, Globe, Home, LifeBuoy, LogOut, Menu, PanelRightClose, PanelRightOpen, Plus, Search, Shield, X } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  useSidebar,
} from "@/components/ui/sidebar"
import { LiveDot } from "@/components/kit/status-badge"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { cn } from "@/lib/utils"
import { DASHBOARD, PAYMENT } from "@/content/copy"
import { clientsFromCredits, isLowBalance, useLastPurchase } from "./balance"
import { ADMIN_NAV, CREATE_ITEMS, NEW_CAMPAIGN_HREF, USER_ACCOUNT_LINKS, USER_NAV, isNavActive, visibleNav, type NavBadgeKey, type NavGroup, type NavLink } from "./nav"

export interface ShellUser {
  name: string | null
  email: string
  role: "CLIENT" | "OPERATOR" | "ADMIN"
}

/** Wait level of the oldest item behind a badge (PaymentQueueSummary.oldestLevel). */
export type NavBadgeLevel = "ok" | "warn" | "late"

/** One nav badge: a count, plus an optional wait level that colours it (admin pending payments). */
export interface NavBadge {
  count: number
  level?: NavBadgeLevel | null
  /** Screen-reader / tooltip text, e.g. «3 تحويلات مستنية · أقدم واحد من 47 دقيقة». */
  label?: string
}

export interface AppShellProps {
  variant: "user" | "admin"
  user: ShellUser
  children: ReactNode
  /** Nav groups. Default: USER_NAV for "user", ADMIN_NAV for "admin". */
  nav?: NavGroup[]
  /**
   * Badge values by `NavLink.badgeKey`. When omitted for "admin", the shell reads
   * `GET /api/me → paymentQueue` itself (pending payments + oldest wait level).
   */
  badges?: Partial<Record<NavBadgeKey, NavBadge>>
  /** Sidebar expanded at first paint (read the `sidebar_state` cookie on the server). Default true. */
  defaultOpen?: boolean
}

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
  creditsPerRecord?: number
  /** Open payment order (awaiting transfer / under review / needs info). */
  openOrder?: { id: string; reference: string; status: string } | null
}

interface MeLite {
  paymentQueue?: { pendingReview: number; needsInfo: number; oldestWaitingMinutes: number | null; oldestLevel: NavBadgeLevel | null }
}

const ROLE_LABEL: Record<ShellUser["role"], string> = { CLIENT: "حسابك", OPERATOR: "دعم فني", ADMIN: "مدير النظام" }
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
const BADGE_TONE: Record<NavBadgeLevel, string> = {
  ok: "bg-primary text-primary-foreground",
  warn: "bg-warning text-warning-foreground",
  late: "bg-destructive text-destructive-foreground",
}

function initials(u: ShellUser) {
  const src = (u.name || u.email).trim()
  const parts = src.split(/\s+/).filter(Boolean)
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : src.slice(0, 2)).toUpperCase()
}

/** «3 تحويلات مستنية · أقدم واحد من 47 دقيقة» */
export function paymentBadgeFromQueue(q: MeLite["paymentQueue"] | null | undefined): NavBadge | undefined {
  if (!q) return undefined
  const count = q.pendingReview
  const age = q.oldestWaitingMinutes
  const ageText = age == null ? "" : age < 60 ? ` · أقدم واحد من ${formatNumber(age)} دقيقة` : ` · أقدم واحد من ${formatNumber(Math.floor(age / 60))} ساعة`
  return { count, level: q.oldestLevel ?? "ok", label: `${formatNumber(count)} تحويل مستني مراجعة${ageText}` }
}

/**
 * App + admin shell (design-system-b §5.9) on the shadcn Sidebar: expanded with
 * labels by default at desktop (16rem, opt-in 4rem icon rail, state in the
 * `sidebar_state` cookie), a sheet from the right on phones, and a slim top bar
 * with search, notifications and the «رصيد عملاء» pill. Pages own their headers.
 */
export function AppShell({ defaultOpen = true, ...props }: AppShellProps) {
  return (
    <SidebarProvider defaultOpen={defaultOpen} className="bg-canvas">
      <ShellInner {...props} />
    </SidebarProvider>
  )
}

function ShellInner({ variant, user, children, nav, badges: badgesProp }: Omit<AppShellProps, "defaultOpen">) {
  const pathname = usePathname()
  const router = useRouter()
  const { setOpenMobile, state, toggleSidebar } = useSidebar()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const isUser = variant === "user"
  const home = isUser ? "/dashboard" : "/admin"

  const { data: wallet } = useSWR<WalletLite>(isUser ? "/api/wallet" : null, fetcher, { refreshInterval: 60_000 })
  const { data: notes, mutate: mutateNotes } = useSWR<{ items: Notice[]; unread: number }>(isUser ? "/api/notifications" : null, fetcher, { refreshInterval: 60_000 })
  const { data: overview } = useSWR<Overview>(!isUser ? "/api/admin/overview" : null, fetcher, { refreshInterval: 60_000 })
  const { data: me } = useSWR<MeLite>(!isUser && !badgesProp ? "/api/me" : null, fetcher, { refreshInterval: 60_000 })
  const { data: dc } = useSWR<{ access: { state: string } | null }>(isUser ? "/api/data-center/access" : null, fetcher, { revalidateOnFocus: false })
  const lastPurchase = useLastPurchase(isUser)

  const groups = useMemo(() => visibleNav(nav ?? (isUser ? USER_NAV : ADMIN_NAV), { dataCenter: !!dc?.access }), [nav, isUser, dc])

  const badges: Partial<Record<NavBadgeKey, NavBadge>> = badgesProp ?? {
    pendingPayments: paymentBadgeFromQueue(me?.paymentQueue) ?? (overview ? { count: overview.pendingPayments } : undefined),
    openContacts: overview ? { count: overview.openContacts, label: `${formatNumber(overview.openContacts)} رسالة مفتوحة` } : undefined,
    unread: notes ? { count: notes.unread } : undefined,
  }

  const cpr = wallet?.creditsPerRecord ?? 1
  const clients = wallet ? clientsFromCredits(wallet.availableCredits, cpr) : null
  const low = !!wallet && isLowBalance(wallet.availableCredits, lastPurchase)

  // Close the phone sheet on navigation.
  useEffect(() => setOpenMobile(false), [pathname, setOpenMobile])

  // Admin: the waiting count in the tab title, «(3) …».
  const pending = badges.pendingPayments?.count ?? 0
  useEffect(() => {
    if (isUser) return
    const base = document.title.replace(/^\(\d+\)\s*/, "")
    document.title = pending > 0 ? `(${pending}) ${base}` : base
  }, [isUser, pending, pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const go = (href: string) => {
    setPaletteOpen(false)
    router.push(href)
  }
  const markAllRead = async () => {
    await fetch("/api/notifications/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })
    void mutateNotes()
  }

  const allLinks = useMemo(() => [...groups.flatMap((g) => g.items), ...(isUser ? USER_ACCOUNT_LINKS : [])], [groups, isUser])
  const current = allLinks.find((i) => isNavActive(pathname, i))

  const creditsPill = isUser ? (
    <Link
      href="/dashboard/credits"
      className={cn(
        "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors md:h-9",
        low ? "bg-warning-soft text-warning-ink ring-1 ring-inset ring-warning/30 hover:bg-warning-soft/80" : "bg-accent text-accent-foreground hover:bg-accent/80",
        focus,
      )}
    >
      <span className="max-sm:sr-only">{DASHBOARD.balance.title}</span>
      <span className="num">{clients == null ? "—" : formatNumber(clients)}</span>
      <span className="sm:sr-only">{DASHBOARD.balance.leads}</span>
      {low ? <span className="sr-only">· {DASHBOARD.lowBalance.pill}</span> : null}
    </Link>
  ) : null

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground">
        تخطي للمحتوى
      </a>

      <Sidebar side="right" collapsible="icon" className="border-sidebar-border">
        <SidebarHeader className="h-16 flex-row items-center gap-2 border-b border-sidebar-border px-4 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-2">
          <span className="group-data-[collapsible=icon]:hidden">
            <Logo href={home} size="md" />
          </span>
          <span className="hidden group-data-[collapsible=icon]:block">
            <Logo href={home} size="xs" showWordmark={false} />
          </span>
          {!isUser ? <Badge tone="info" className="group-data-[collapsible=icon]:hidden">لوحة الأدمن</Badge> : null}
          <span className="flex-1" />
          <button type="button" onClick={() => setOpenMobile(false)} aria-label="اقفل القائمة" className={cn("flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-sidebar-accent md:hidden", focus)}>
            <X className="size-5" aria-hidden />
          </button>
        </SidebarHeader>

        <SidebarContent className="py-2">
          {isUser ? (
            <SidebarGroup>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    tooltip={{ children: "حملة جديدة", side: "left" }}
                    // Tinted, not solid: the page keeps the only primary button in view.
                    className="bg-accent font-semibold text-accent-foreground ring-1 ring-inset ring-primary/20 hover:bg-primary/15 hover:text-accent-foreground active:bg-primary/20 active:text-accent-foreground"
                  >
                    <Link href={NEW_CAMPAIGN_HREF}>
                      <Plus aria-hidden />
                      <span>حملة جديدة</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroup>
          ) : null}

          <nav aria-label="القائمة الرئيسية">
            {groups.map((g, gi) => (
              <SidebarGroup key={g.title ?? gi}>
                {g.title ? <SidebarGroupLabel>{g.title}</SidebarGroupLabel> : null}
                <SidebarGroupContent>
                  <SidebarMenu>
                    {g.items.map((i) => (
                      <NavItem key={i.href} item={i} active={isNavActive(pathname, i)} badge={i.badgeKey ? badges[i.badgeKey] : undefined} />
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
          </nav>
        </SidebarContent>

        <SidebarFooter className="gap-2 border-t border-sidebar-border p-3">
          {isUser && wallet?.openOrder ? (
            <Link
              href={`/dashboard/billing/${wallet.openOrder.id}`}
              className={cn("flex min-h-11 items-center gap-2 rounded-lg bg-warning-soft px-3 py-2 text-meta font-semibold text-warning-ink group-data-[collapsible=icon]:hidden", focus)}
            >
              {wallet.openOrder.status === "PENDING_REVIEW" ? <LiveDot /> : <span aria-hidden className="size-2 shrink-0 rounded-full bg-warning" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate">{PAYMENT.openOrder[wallet.openOrder.status] ?? wallet.openOrder.status}</span>
                <span className="block text-xs font-medium">
                  <bdi dir="ltr" className="num">
                    {wallet.openOrder.reference}
                  </bdi>
                </span>
              </span>
            </Link>
          ) : null}
          <SidebarMenu>
            <SidebarMenuItem>
              <UserMenu user={user} variant={variant} onGo={go} onPalette={() => setPaletteOpen(true)} />
            </SidebarMenuItem>
            <SidebarMenuItem className="hidden md:block">
              <SidebarMenuButton onClick={toggleSidebar} tooltip={{ children: "وسّع القائمة", side: "left" }} aria-expanded={state === "expanded"}>
                {state === "expanded" ? <PanelRightClose aria-hidden /> : <PanelRightOpen aria-hidden />}
                <span>صغّر القائمة</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      <div className="flex min-h-svh min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-1 sm:gap-2 border-b bg-background/90 px-3 backdrop-blur sm:px-4 lg:gap-4 lg:px-6">
          <MobileMenuButton />
          <span className="md:hidden">
            <Logo href={home} size="xs" />
          </span>
          {current ? (
            <nav aria-label="المسار" className="hidden min-w-0 items-center gap-1.5 text-sm md:flex">
              <span className="truncate font-semibold text-foreground">{current.label}</span>
            </nav>
          ) : null}
          <span className="flex-1" />
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className={cn("hidden h-9 w-56 items-center gap-2 rounded-lg border border-border-strong bg-card px-3 text-sm text-subtle-foreground transition-colors hover:bg-canvas lg:flex", focus)}
          >
            <Search className="size-4" aria-hidden />
            <span className="flex-1 text-start">بحث سريع</span>
            <kbd dir="ltr" className="num rounded border bg-muted px-1.5 text-xs text-muted-foreground">
              Ctrl K
            </kbd>
          </button>
          <Button variant="ghost" size="icon" className="hidden sm:inline-flex lg:hidden" onClick={() => setPaletteOpen(true)} aria-label="بحث سريع">
            <Search aria-hidden />
          </Button>
          <NotificationsMenu variant={variant} notes={notes} overview={overview} onReadAll={markAllRead} />
          {creditsPill}
        </header>

        <main id="main" className="min-w-0 flex-1">
          {children}
        </main>
      </div>

      <CommandDialog open={paletteOpen} onOpenChange={setPaletteOpen} title="بحث سريع" description="انتقل لأي صفحة أو ابدأ حملة">
        <CommandInput placeholder="اكتب اسم صفحة أو إجراء…" />
        <CommandList>
          <CommandEmpty>مفيش نتايج.</CommandEmpty>
          {isUser ? (
            <CommandGroup heading="ابدأ">
              {CREATE_ITEMS.map((c) => (
                <CommandItem key={c.href} onSelect={() => go(c.href)}>
                  <c.icon /> {c.label}
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}
          <CommandGroup heading="الصفحات">
            {allLinks.map((i) => (
              <CommandItem key={i.href} onSelect={() => go(i.href)}>
                <i.icon /> {i.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  )
}

function NavItem({ item: i, active, badge }: { item: NavLink; active: boolean; badge?: NavBadge }) {
  const count = badge?.count ?? 0
  const tone = BADGE_TONE[badge?.level ?? "ok"]
  const label = count > 0 && badge?.label ? `${i.label} · ${badge.label}` : i.label
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={{ children: label, side: "left" }}>
        <Link href={i.href} aria-current={active ? "page" : undefined}>
          <i.icon strokeWidth={1.75} aria-hidden />
          <span>{i.label}</span>
        </Link>
      </SidebarMenuButton>
      {count > 0 ? (
        <>
          <SidebarMenuBadge className={tone} aria-label={badge?.label ?? `${formatNumber(count)}`}>
            {formatNumber(count)}
          </SidebarMenuBadge>
          {/* Rail mode: a small corner number, never just a dot (§5.9). */}
          <span aria-hidden className={cn("num pointer-events-none absolute end-0.5 top-0.5 hidden h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full px-1 text-xs font-semibold leading-none ring-2 ring-sidebar group-data-[collapsible=icon]:flex", tone)}>
            {count > 99 ? "99+" : count}
          </span>
        </>
      ) : null}
    </SidebarMenuItem>
  )
}

function MobileMenuButton() {
  const { setOpenMobile } = useSidebar()
  return (
    <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpenMobile(true)} aria-label="افتح القائمة">
      <Menu aria-hidden />
    </Button>
  )
}

function UserMenu({ user, variant, onGo, onPalette }: { user: ShellUser; variant: "user" | "admin"; onGo: (href: string) => void; onPalette: () => void }) {
  const staff = user.role === "ADMIN" || user.role === "OPERATOR"
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarMenuButton size="lg" tooltip={{ children: user.name || user.email, side: "left" }}>
          <span className="sr-only">حسابك:</span>
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-xs font-semibold text-primary">
            {initials(user)}
          </span>
          <span className="min-w-0 flex-1 text-start leading-tight">
            <span className="block truncate text-sm font-semibold text-foreground">{variant === "admin" ? "إدارة جوميكسو" : user.name || user.email}</span>
            <span className="block truncate text-xs text-muted-foreground">{ROLE_LABEL[user.role]}</span>
          </span>
          <ChevronsUpDown className="size-4 text-subtle-foreground" aria-hidden />
        </SidebarMenuButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate text-sm font-semibold text-foreground">{user.name || user.email}</span>
          <span className="block truncate text-xs text-muted-foreground">
            <bdi dir="ltr">{user.email}</bdi>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {variant === "user"
          ? USER_ACCOUNT_LINKS.map((l) => (
              <DropdownMenuItem key={l.href} onSelect={() => onGo(l.href)}>
                <l.icon /> {l.label}
              </DropdownMenuItem>
            ))
          : null}
        {staff ? (
          variant === "admin" ? (
            <DropdownMenuItem onSelect={() => onGo("/dashboard")}>
              <Home /> مساحة العميل
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={() => onGo("/admin")}>
              <Shield /> لوحة الأدمن
            </DropdownMenuItem>
          )
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onPalette}>
          <Search /> بحث سريع
          <kbd dir="ltr" className="num ms-auto text-xs text-muted-foreground">
            Ctrl K
          </kbd>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onGo("/contact?topic=SUPPORT")}>
          <LifeBuoy /> كلّم الدعم
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onGo("/")}>
          <Globe /> الموقع
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => signOut({ callbackUrl: "/" })}>
          <LogOut /> تسجيل خروج
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function NotificationsMenu({ variant, notes, overview, onReadAll }: { variant: "user" | "admin"; notes?: { items: Notice[]; unread: number }; overview?: Overview; onReadAll: () => void }) {
  const router = useRouter()
  const adminItems = overview
    ? [
        { n: overview.pendingPayments, label: "تحويل مستني مراجعة", href: "/admin/payments" },
        { n: overview.needsInfoPayments, label: "طلب مستني معلومة من العميل", href: "/admin/payments?status=NEEDS_INFO" },
        { n: overview.openContacts, label: "رسالة تواصل مفتوحة", href: "/admin/privacy" },
        { n: overview.mergeCandidates, label: "تطابق محتاج مراجعة", href: "/admin/data" },
        { n: overview.failedJobs7d, label: "حملة وقفت آخر 7 أيام", href: "/admin/jobs?status=FAILED" },
      ].filter((x) => x.n > 0)
    : []
  const count = variant === "admin" ? adminItems.reduce((s, x) => s + x.n, 0) : notes?.unread ?? 0
  const label = count ? `الإشعارات (${formatNumber(count)} جديد)` : "الإشعارات"

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={label}>
          <Bell aria-hidden />
          {count > 0 ? <span aria-hidden className="absolute end-2 top-2 size-2 rounded-full bg-destructive ring-2 ring-background" /> : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-1.5rem))] p-0">
        <div className="flex h-12 items-center justify-between border-b px-3">
          <p className="text-sm font-semibold text-foreground">{variant === "admin" ? "محتاج انتباهك" : "الإشعارات"}</p>
          {variant === "user" && count > 0 ? (
            <button onClick={onReadAll} className={cn("h-9 rounded-md px-2 text-meta font-medium text-primary hover:underline", focus)}>
              اعتبرها اتقرت
            </button>
          ) : null}
        </div>
        <div className="p-1">
          {variant === "admin" ? (
            adminItems.length ? (
              adminItems.map((x) => (
                <DropdownMenuItem key={x.href} onSelect={() => router.push(x.href)} className="min-h-11">
                  <span className="num flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-semibold text-primary">{formatNumber(x.n)}</span>
                  <span className="text-sm text-foreground">{x.label}</span>
                </DropdownMenuItem>
              ))
            ) : (
              <p className="px-3 py-8 text-center text-sm text-muted-foreground">كله تمام، مفيش حاجة مستنياك.</p>
            )
          ) : notes?.items?.length ? (
            <div className="max-h-[24rem] overflow-y-auto">
              {notes.items.slice(0, 8).map((n) => (
                <DropdownMenuItem key={n.id} onSelect={() => n.link && router.push(n.link)} className="flex-col items-start gap-0.5 py-2.5">
                  <span className="flex w-full items-center gap-2">
                    {!n.readAt ? <span className="size-2 shrink-0 rounded-full bg-primary" aria-label="جديد" /> : null}
                    <span className="truncate text-sm font-semibold text-foreground">{n.title}</span>
                  </span>
                  <span className="line-clamp-2 text-meta text-muted-foreground">{n.body}</span>
                  <span className="text-xs text-subtle-foreground">{formatDate(n.createdAt)}</span>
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
