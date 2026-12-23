import {
  BarChart3,
  Bookmark,
  Briefcase,
  CreditCard,
  Database,
  FileClock,
  Filter,
  GitMerge,
  Gauge,
  Home,
  Mail,
  Plug,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Star,
  Table2,
  Target,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react"

/** Keys a nav item can carry a count badge for (passed to <AppShell badges>). */
export type NavBadgeKey = "pendingPayments" | "openContacts" | "unread"

export interface NavLink {
  href: string
  label: string
  icon: LucideIcon
  exact?: boolean
  /** Other path prefixes that should highlight this item. */
  alsoActive?: string[]
  badgeKey?: NavBadgeKey
  /** Shown only when the customer has this access (admin-granted). Hidden otherwise, never a locked screen. */
  requires?: "dataCenter"
}

export interface NavGroup {
  title?: string
  items: NavLink[]
}

/** The ONE place every "new campaign" entry leads to. */
export const NEW_CAMPAIGN_HREF = "/dashboard/campaigns/new"
/** The free plan flow (who + where, 2 screens). New users without a plan start here. */
export const PLAN_HREF = "/start"

/**
 * Customer nav: at most 6 items (app-ux D7). Campaigns hold their targeting
 * plans; «بتتابعهم» are the clients you follow; the library shows only when granted.
 * Account pages (business profile, settings) live in the user menu.
 */
export const USER_NAV: NavGroup[] = [
  {
    items: [
      { href: "/dashboard", label: "الرئيسية", icon: Home, exact: true },
      { href: "/dashboard/jobs", label: "حملاتي", icon: Table2, alsoActive: ["/dashboard/results", "/dashboard/campaigns", "/dashboard/plans", "/dashboard/search"] },
      { href: "/dashboard/prospects", label: "بتتابعهم", icon: Star },
      { href: "/dashboard/lists", label: "القوايم المحفوظة", icon: Bookmark },
      { href: "/dashboard/data-center", label: "مكتبة جوميكسو", icon: Database, requires: "dataCenter" },
      { href: "/dashboard/credits", label: "رصيدك", icon: Wallet, alsoActive: ["/dashboard/billing"] },
    ],
  },
]

/** Account pages (user menu + command palette), not in the main nav. */
export const USER_ACCOUNT_LINKS: NavLink[] = [
  { href: "/dashboard/profile", label: "ملف شغلك", icon: Briefcase, alsoActive: ["/dashboard/onboarding"] },
  { href: "/dashboard/plans", label: "خططي المحفوظة", icon: Target },
  { href: "/dashboard/settings", label: "الإعدادات", icon: Settings },
]

/** Quick-create entries (command palette). All campaigns go through the same builder. */
export const CREATE_ITEMS: { href: string; label: string; hint: string; icon: LucideIcon }[] = [
  { href: NEW_CAMPAIGN_HREF, label: "حملة جديدة بالرسايل", hint: "عملاء مناسبين + رسالة أولى لكل عميل", icon: Sparkles },
  { href: `${NEW_CAMPAIGN_HREF}?mode=BASIC`, label: "حملة من غير رسايل", hint: "عملاء حسب النشاط والمنطقة", icon: Users },
  { href: "/dashboard/lists?new=1", label: "قايمة متابعة جديدة", hint: "جمّع فيها عملاء من أي حملة", icon: Bookmark },
]

/** Admin console, grouped by area. Payments first (they are the customer's time-to-value). */
export const ADMIN_NAV: NavGroup[] = [
  {
    items: [
      { href: "/admin", label: "نظرة عامة", icon: Home, exact: true },
      { href: "/admin/payments", label: "صندوق التحويلات", icon: CreditCard, badgeKey: "pendingPayments" },
    ],
  },
  {
    title: "التشغيل",
    items: [
      { href: "/admin/jobs", label: "الحملات", icon: Search },
      { href: "/admin/users", label: "المستخدمين", icon: Users },
      { href: "/admin/privacy", label: "الرسايل وطلبات الإزالة", icon: Mail, badgeKey: "openContacts" },
      { href: "/admin/funnel", label: "رحلة الزائر", icon: Filter },
    ],
  },
  {
    title: "البيانات",
    items: [
      { href: "/admin/data-center", label: "مركز البيانات", icon: Database },
      { href: "/admin/providers", label: "مصادر البيانات", icon: Plug },
      { href: "/admin/provider-costs", label: "التكاليف والهوامش", icon: BarChart3 },
      { href: "/admin/ai", label: "الذكاء الاصطناعي", icon: Sparkles },
      { href: "/admin/data", label: "المكرر والاستيراد", icon: GitMerge },
      { href: "/admin/quality", label: "مراجعة الجودة", icon: Gauge },
    ],
  },
  {
    title: "المحتوى",
    items: [{ href: "/admin/reviews", label: "تقييمات العملاء", icon: Star }],
  },
  {
    title: "النظام",
    items: [
      { href: "/admin/settings", label: "الإعدادات", icon: SlidersHorizontal },
      { href: "/admin/audit", label: "سجل التغييرات", icon: FileClock },
    ],
  },
]

/** Is this nav link the current page? */
export function isNavActive(pathname: string, i: Pick<NavLink, "href" | "exact" | "alsoActive">): boolean {
  const base = i.href.split("?")[0]
  if (i.exact) return pathname === base
  return [base, ...(i.alsoActive ?? [])].some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

/** Filters items the customer can't open (e.g. the library without a grant). */
export function visibleNav(groups: NavGroup[], access: { dataCenter: boolean }): NavGroup[] {
  return groups.map((g) => ({ ...g, items: g.items.filter((i) => !i.requires || access[i.requires]) })).filter((g) => g.items.length > 0)
}
