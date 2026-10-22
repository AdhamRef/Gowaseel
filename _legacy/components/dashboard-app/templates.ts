import { Briefcase, Building2, Calculator, Dumbbell, Factory, GraduationCap, Home, Hotel, Megaphone, Code2, Scale, Scissors, Smile, Truck, UtensilsCrossed, School, type LucideIcon } from "lucide-react"
import type { Hue } from "@/components/kit"

export type Intent = "INDIVIDUAL" | "BUSINESS"

/** A pre-configured search ("start from a template"). Keys must exist in server/taxonomy. */
export interface SearchTemplate {
  id: string
  title: string
  description: string
  intent: Intent
  categoryKey: string
  governorateKey: string
  cityKey?: string
  count: number
  requirePhone?: boolean
  requireWebsite?: boolean
  icon: LucideIcon
  hue: Hue
}

export const TEMPLATES: SearchTemplate[] = [
  // Sales & client acquisition
  { id: "restaurants-new-cairo", title: "مطاعم في القاهرة الجديدة", description: "لو بتبيع منيو ديجيتال، توصيل، أو تجهيزات مطاعم.", intent: "BUSINESS", categoryKey: "restaurants", governorateKey: "cairo", cityKey: "new-cairo", count: 50, requirePhone: true, icon: UtensilsCrossed, hue: "coral" },
  { id: "dental-giza", title: "عيادات أسنان في الجيزة", description: "لأنظمة الحجز، التسويق الطبي، أو المستلزمات.", intent: "BUSINESS", categoryKey: "dental-clinics", governorateKey: "giza", count: 50, requirePhone: true, icon: Smile, hue: "teal" },
  { id: "real-estate-cairo", title: "شركات عقارات في القاهرة", description: "للإعلانات، تصوير العقارات، أو أنظمة CRM.", intent: "BUSINESS", categoryKey: "real-estate", governorateKey: "cairo", count: 100, requirePhone: true, icon: Home, hue: "blue" },
  { id: "gyms-alex", title: "جيمات في الإسكندرية", description: "لمعدات الرياضة، المكملات، أو أنظمة الاشتراكات.", intent: "BUSINESS", categoryKey: "gyms", governorateKey: "alexandria", count: 50, icon: Dumbbell, hue: "emerald" },
  { id: "salons-cairo", title: "صالونات تجميل في القاهرة", description: "لمنتجات التجميل، الحجز أونلاين، أو السوشيال ميديا.", intent: "BUSINESS", categoryKey: "beauty-salons", governorateKey: "cairo", count: 50, icon: Scissors, hue: "magenta" },
  { id: "factories-10th", title: "مصانع في العاشر من رمضان", description: "للخامات، التغليف، الصيانة الصناعية أو الشحن.", intent: "BUSINESS", categoryKey: "factories", governorateKey: "sharqia", cityKey: "10th-of-ramadan", count: 100, icon: Factory, hue: "amber" },
  { id: "schools-giza", title: "مدارس في الجيزة", description: "للأنشطة، الزي المدرسي، أو أنظمة إدارة المدارس.", intent: "BUSINESS", categoryKey: "schools", governorateKey: "giza", count: 50, icon: School, hue: "violet" },
  { id: "hotels-red-sea", title: "فنادق في البحر الأحمر", description: "للتوريدات الفندقية، الرحلات، أو التسويق السياحي.", intent: "BUSINESS", categoryKey: "hotels", governorateKey: "red-sea", count: 50, icon: Hotel, hue: "blue" },
  // Opportunities for individuals
  { id: "software-cairo", title: "شركات برمجيات في القاهرة", description: "للمطورين والمصممين — جهات تقدر تعرض عليها شغلك.", intent: "INDIVIDUAL", categoryKey: "software-companies", governorateKey: "cairo", count: 50, requireWebsite: true, icon: Code2, hue: "violet" },
  { id: "agencies-cairo", title: "وكالات تسويق في القاهرة", description: "للمسوقين وصناع المحتوى والمصممين.", intent: "INDIVIDUAL", categoryKey: "marketing-agencies", governorateKey: "cairo", count: 50, requireWebsite: true, icon: Megaphone, hue: "magenta" },
  { id: "accounting-giza", title: "مكاتب محاسبة في الجيزة", description: "للمحاسبين وخريجي التجارة.", intent: "INDIVIDUAL", categoryKey: "accounting-firms", governorateKey: "giza", count: 50, icon: Calculator, hue: "emerald" },
  { id: "training-alex", title: "مراكز تدريب في الإسكندرية", description: "للمدربين والمحاضرين — جهات ممكن تتعاون معاها.", intent: "INDIVIDUAL", categoryKey: "training-centers", governorateKey: "alexandria", count: 50, icon: GraduationCap, hue: "amber" },
  { id: "law-cairo", title: "مكاتب محاماة في القاهرة", description: "لخريجي الحقوق والمساعدين القانونيين.", intent: "INDIVIDUAL", categoryKey: "law-firms", governorateKey: "cairo", count: 50, icon: Scale, hue: "slate" },
  { id: "logistics-cairo", title: "شركات شحن ولوجستيات", description: "لمتخصصي سلاسل الإمداد وخدمة العملاء.", intent: "INDIVIDUAL", categoryKey: "logistics", governorateKey: "cairo", count: 50, icon: Truck, hue: "teal" },
]

export const TEMPLATE_GROUPS: { intent: Intent; title: string; description: string; icon: LucideIcon }[] = [
  { intent: "BUSINESS", title: "عملاء محتملين", description: "للشركات وفرق المبيعات والفريلانسرز اللي بيدوروا على عملاء.", icon: Building2 },
  { intent: "INDIVIDUAL", title: "فرص للأفراد", description: "جهات مناسبة لمهارتك تتواصل معاها — مش إعلانات وظائف.", icon: Briefcase },
]

/** Builder URL for a template (all values are re-validated server-side by the search page). */
export function templateHref(t: SearchTemplate): string {
  const qs = new URLSearchParams({ intent: t.intent, category: t.categoryKey, gov: t.governorateKey, count: String(t.count) })
  if (t.cityKey) qs.set("city", t.cityKey)
  if (t.requirePhone) qs.set("phone", "1")
  if (t.requireWebsite) qs.set("web", "1")
  return `/dashboard/campaigns/new?${qs}`
}
