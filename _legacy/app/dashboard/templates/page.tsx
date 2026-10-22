import Link from "next/link"
import { ArrowLeft, LayoutTemplate, Plus } from "lucide-react"
import { HueDot, Page, PageHeader, SectionTitle, focusRing } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { TEMPLATE_GROUPS, TEMPLATES, templateHref, type SearchTemplate } from "@/components/dashboard-app/templates"
import { getCategory } from "@/server/taxonomy/categories"
import { getCity, getGovernorate } from "@/server/taxonomy/geo"
import { cn } from "@/lib/utils"

function TemplateCard({ t }: { t: SearchTemplate }) {
  const gov = getGovernorate(t.governorateKey)
  const city = getCity(t.governorateKey, t.cityKey)
  const where = [city && city.ar !== gov?.ar ? city.ar : null, gov?.ar].filter(Boolean).join("، ")
  const chips = [getCategory(t.categoryKey)?.ar, where, `${t.count} صف`, t.requirePhone ? "بتليفون" : null, t.requireWebsite ? "بموقع" : null].filter(Boolean) as string[]
  return (
    <Link
      href={templateHref(t)}
      className={cn("card-sheen hover-gradient group flex flex-col rounded-xl border border-border p-4 transition-transform hover:-translate-y-0.5", focusRing)}
    >
      <div className="flex items-start justify-between gap-3">
        <HueDot hue={t.hue} icon={<t.icon />} size="lg" />
        <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          استخدم <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        </span>
      </div>
      <h3 className="mt-3 text-sm font-semibold text-foreground">{t.title}</h3>
      <p className="mt-1 text-[0.8125rem] leading-6 text-muted-foreground">{t.description}</p>
      <div className="mt-auto flex flex-wrap gap-1 pt-3">
        {chips.map((c) => (
          <span key={c} className="rounded-md bg-[#f5f5f3] px-1.5 py-0.5 text-[0.6875rem] text-[#4d4d49]">
            {c}
          </span>
        ))}
      </div>
    </Link>
  )
}

/** Template gallery: pre-configured searches that open the builder prefilled. */
export default function TemplatesPage() {
  return (
    <Page>
      <PageHeader
        title="أفكار حملات جاهزة"
        icon={<LayoutTemplate />}
        hue="amber"
        description="ابدأ من بحث متظبط مسبقًا — هيفتحلك الفلاتر جاهزة، تعدّل فيها اللي عايزه وتشوف التكلفة قبل ما تأكد."
        actions={
          <Button asChild variant="outline">
            <Link href="/dashboard/campaigns/new">
              <Plus aria-hidden /> ابدأ من الصفر
            </Link>
          </Button>
        }
      />
      {TEMPLATE_GROUPS.map((g) => (
        <section key={g.intent} className="space-y-3" aria-labelledby={`tg-${g.intent}`}>
          <div>
            <SectionTitle>
              <span id={`tg-${g.intent}`}>{g.title}</span>
            </SectionTitle>
            <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">{g.description}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {TEMPLATES.filter((t) => t.intent === g.intent).map((t) => (
              <TemplateCard key={t.id} t={t} />
            ))}
          </div>
        </section>
      ))}
    </Page>
  )
}
