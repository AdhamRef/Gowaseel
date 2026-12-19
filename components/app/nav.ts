import {
  Target,
  BarChart3,
  Bookmark,
  Briefcase,
  Building2,
  CreditCard,
  Database,
  FileClock,
  Filter,
  Home,
  Plug,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Table2,
  UserSearch,
  Users,
  Gauge,
  GitMerge,
  type LucideIcon,
} from "lucide-react"
import type { Hue } from "@/components/kit"

export interface NavLink {
  href: string
  label: string
  icon: LucideIcon
  exact?: boolean
  /** Other path prefixes that should highlight this item. */
  alsoActive?: string[]
  badgeKey?: "pendingPayments" | "unread"
  /** Shown only when the customer has this access (admin-granted). */
  requires?: "dataCenter"
}

export interface NavGroup {
  title?: string
  items: NavLink[]
}

/** The ONE place every "new search / campaign" entry leads to. */
export const NEW_CAMPAIGN_HREF = "/dashboard/campaigns/new"

/**
 * Customer workspace: campaigns (each one is a results table) → saved leads
 * and lists. "حملة جديدة" is the primary button above the nav.
 */
export const USER_NAV: NavGroup[] = [
  {
    items: [
      { href: "/dashboard", label: "الرئيسية", icon: Home, exact: true },
      { href: "/dashboard/plans", label: "خططي", icon: Target },
      { href: "/dashboard/jobs", label: "الحملات", icon: Table2, alsoActive: ["/dashboard/results", "/dashboard/campaigns"] },
      { href: "/dashboard/prospects", label: "العملاء المحفوظين", icon: Star },
      { href: "/dashboard/lists", label: "القوائم", icon: Bookmark },
      { href: "/dashboard/data-center", label: "مكتبة جوميكسو", icon: Database, requires: "dataCenter" },
    ],
  },
  {
    title: "الحساب",
    items: [
      { href: "/dashboard/profile", label: "ملف شركتي", icon: Briefcase, alsoActive: ["/dashboard/onboarding"] },
      { href: "/dashboard/settings", label: "الإعدادات", icon: Settings },
    ],
  },
]

/** Quick-create entries (command palette, home). All campaigns go through the same builder. */
export const CREATE_ITEMS: { href: string; label: string; hint: string; icon: LucideIcon; hue: Hue }[] = [
  { href: NEW_CAMPAIGN_HREF, label: "حملة بالذكاء الاصطناعي", hint: "شركات مناسبة + فكرة بيع ورسالة لكل شركة", icon: Sparkles, hue: "magenta" },
  { href: `${NEW_CAMPAIGN_HREF}?mode=BASIC`, label: "بيانات شركات فقط", hint: "عملاء محتملين حسب النشاط والمنطقة", icon: Building2, hue: "blue" },
  { href: `${NEW_CAMPAIGN_HREF}?intent=INDIVIDUAL`, label: "جهات وفرص لمهارتك", hint: "جهات مناسبة تتواصل معاها", icon: UserSearch, hue: "violet" },
  { href: "/dashboard/lists?new=1", label: "قائمة فاضية", hint: "جمّع فيها شركات من أي حملة", icon: Bookmark, hue: "emerald" },
]

/** Admin console — grouped by area. */
export const ADMIN_NAV: NavGroup[] = [
  { items: [{ href: "/admin", label: "نظرة عامة", icon: Home, exact: true }] },
  {
    title: "التشغيل",
    items: [
      { href: "/admin/payments", label: "مراجعة المدفوعات", icon: CreditCard, badgeKey: "pendingPayments" },
      { href: "/admin/jobs", label: "عمليات البحث", icon: Search },
      { href: "/admin/users", label: "المستخدمين والدعم", icon: Users },
      { href: "/admin/funnel", label: "القمع والتحويل", icon: Filter },
    ],
  },
  {
    title: "البيانات",
    items: [
      { href: "/admin/data-center", label: "مركز البيانات", icon: Database },
      { href: "/admin/providers", label: "مصادر البيانات", icon: Plug },
      { href: "/admin/provider-costs", label: "التكاليف والهوامش", icon: BarChart3 },
      { href: "/admin/ai", label: "الذكاء الاصطناعي", icon: Sparkles },
      { href: "/admin/data", label: "جودة البيانات", icon: GitMerge },
      { href: "/admin/quality", label: "جودة الشركات والمعايرة", icon: Gauge },
    ],
  },
  {
    title: "المحتوى والتسعير",
    items: [
      { href: "/admin/reviews", label: "تقييمات العملاء", icon: Star },
    ],
  },
  {
    title: "النظام",
    items: [
      { href: "/admin/privacy", label: "الخصوصية والإزالة", icon: ShieldCheck },
      { href: "/admin/settings", label: "الإعدادات", icon: SlidersHorizontal },
      { href: "/admin/audit", label: "سجل التدقيق", icon: FileClock },
    ],
  },
]
