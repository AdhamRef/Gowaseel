"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { ArrowLeft, ArrowRight, Briefcase, Check, Coins, GraduationCap, ListChecks, Loader2, MapPin, Search, Tag } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { HueDot, type Hue } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { SearchSelect, type SearchGroup } from "@/components/inputs/search-select"
import { api, ApiError } from "@/lib/client/api"
import { cn } from "@/lib/utils"
import { BusinessTypePicker } from "@/components/inputs/business-type-picker"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import type { Journey } from "./journey-picker"

const ANY = "__any"
const GOV_GROUPS: SearchGroup[] = [{ key: "govs", options: GOVERNORATES.map((g) => ({ value: g.key, label: g.ar, hint: g.en, keywords: g.aliases })) }]
const STEPS = ["رحلتك", "أول بحث", "جاهز"]

const JOURNEYS: { value: Journey; title: string; desc: string; icon: ReactNode; hue: Hue }[] = [
  { value: "INDIVIDUAL", title: "بدوّر على فرص", desc: "طالب، خريج، فريلانسر أو صاحب مهارة — عايز توصل لشركات وجهات مناسبة ليك.", icon: <GraduationCap aria-hidden />, hue: "violet" },
  { value: "BUSINESS", title: "بدوّر على عملاء", desc: "وكالة، فريق مبيعات أو مورد — عايز قائمة أنشطة تجارية تستهدفها.", icon: <Briefcase aria-hidden />, hue: "blue" },
]

/**
 * Journey picker, kept for INDIVIDUALS only — business visitors are sent to
 * the guided campaign funnel (/start). Three steps (one question per screen):
 * journey → (optional) first-search setup → ready. Finishing completes
 * onboarding and opens the search builder with the choices prefilled (or
 * returns to the page the user came from).
 */
export function OnboardingWizard({ name, callbackUrl, termsAccepted }: { name: string | null; callbackUrl: string | null; termsAccepted: boolean }) {
  const router = useRouter()
  const { update } = useSession()
  const [step, setStep] = useState(0)
  const [journey, setJourney] = useState<Journey | null>(null)
  const [categoryKey, setCategoryKey] = useState<string | null>(null)
  const [customType, setCustomType] = useState("")
  const [governorateKey, setGovernorateKey] = useState(ANY)
  const [accept, setAccept] = useState(termsAccepted)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const firstName = name?.split(" ")[0]
  const isBiz = journey === "BUSINESS"

  async function finish() {
    if (!journey) return setStep(0)
    if (!accept) return setError("لازم توافق على الشروط وسياسة الخصوصية.")
    setLoading(true)
    setError(null)
    try {
      await api("/api/account/onboarding", { body: { intent: journey, acceptTerms: true } })
      await update() // refresh the session token (onboarding flag) before entering the app
      let target = callbackUrl
      if (!target) {
        const q = new URLSearchParams({ intent: journey, welcome: "1" })
        if (categoryKey) q.set("category", categoryKey)
        else if (customType.trim()) q.set("keywords", customType.trim())
        if (governorateKey !== ANY) q.set("gov", governorateKey)
        target = `/dashboard/campaigns/new?${q.toString()}`
      }
      router.replace(target)
      router.refresh()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "حصلت مشكلة. جرّب تاني.")
      setLoading(false)
    }
  }

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-canvas">
      {/* Thin progress bar + logo */}
      <div className="h-[0.1875rem] bg-muted">
        <div
          role="progressbar"
          aria-label="التقدم في خطوات البداية"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={step + 1}
          className="h-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
        />
      </div>
      <header className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo size="sm" href={null} />
        <p className="text-xs text-muted-foreground" aria-live="polite">
          خطوة {step + 1} من {STEPS.length} · <span className="font-medium text-foreground">{STEPS[step]}</span>
        </p>
      </header>

      <main id="main" className="flex flex-1 justify-center px-4 pb-12 pt-8 sm:items-center sm:pt-4">
        <div className="w-full max-w-[37.5rem]">
          {step === 0 ? (
            <section aria-labelledby="ob-0" className="text-center">
              <p className="text-meta text-muted-foreground">{firstName ? `أهلًا ${firstName}` : "أهلًا بيك"}</p>
              <h1 id="ob-0" className="mt-2 text-2xl font-semibold text-foreground sm:text-h2">إنت هنا عشان إيه؟</h1>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">هنجهزلك البحث والنصايح المناسبة. تقدر تبحث في الاتنين بعدين.</p>

              <div role="radiogroup" aria-labelledby="ob-0" className="mt-8 grid gap-3 text-start sm:grid-cols-2">
                {JOURNEYS.map((j) => {
                  const on = journey === j.value
                  return (
                    <button
                      key={j.value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => (j.value === "BUSINESS" ? router.push("/start") : setJourney(j.value))}
                      onDoubleClick={() => {
                        if (j.value === "BUSINESS") return
                        setJourney(j.value)
                        setStep(1)
                      }}
                      className={cn(
                        "relative flex w-full flex-col items-start gap-4 rounded-xl border bg-card p-5 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                        on ? "border-primary bg-accent shadow-[0_0_0_1px_var(--primary)]" : "border-border-strong hover:border-input",
                      )}
                    >
                      <HueDot hue={j.hue} icon={j.icon} size="lg" />
                      <span className="min-w-0">
                        <span className="block text-base font-semibold text-foreground">{j.title}</span>
                        <span className="mt-1 block text-meta leading-6 text-muted-foreground">{j.desc}</span>
                      </span>
                      <span
                        aria-hidden
                        className={cn(
                          "absolute end-4 top-4 z-10 flex h-5 w-5 items-center justify-center rounded-full border",
                          on ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card",
                        )}
                      >
                        {on ? <Check className="h-3 w-3" /> : null}
                      </span>
                    </button>
                  )
                })}
              </div>

              <Controls>
                <span />
                <Button size="lg" onClick={() => setStep(1)} disabled={!journey}>
                  التالي <ArrowLeft aria-hidden />
                </Button>
              </Controls>
            </section>
          ) : null}

          {step === 1 ? (
            <section aria-labelledby="ob-1" className="text-center">
              <h1 id="ob-1" className="text-2xl font-semibold text-foreground sm:text-h2">
                {isBiz ? "مين العملاء اللي بتستهدفهم؟" : "إيه المجال اللي يناسب مهارتك؟"}
              </h1>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">هنستخدم اختياراتك عشان نجهزلك أول بحث. اختياري — تقدر تغيّرها أو تتخطى الخطوة دي.</p>

              <div className="mt-8 grid gap-3 text-start sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <HueDot hue="amber" icon={<Tag aria-hidden />} size="sm" />
                    <Label htmlFor="ob-category" className="text-meta">{isBiz ? "نوع النشاط" : "مجال الجهات"}</Label>
                  </div>
                  <BusinessTypePicker
                    id="ob-category"
                    categoryKey={categoryKey}
                    customText={customType}
                    onChange={(v) => {
                      setCategoryKey(v.categoryKey)
                      setCustomType(v.customText)
                    }}
                    size="md"
                  />
                </div>
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <HueDot hue="teal" icon={<MapPin aria-hidden />} size="sm" />
                    <Label htmlFor="ob-gov" className="text-meta">المحافظة</Label>
                  </div>
                  <SearchSelect
                    id="ob-gov"
                    size="md"
                    value={governorateKey === ANY ? null : governorateKey}
                    onChange={(v) => setGovernorateKey(v ?? ANY)}
                    groups={GOV_GROUPS}
                    anyLabel="هحدد بعدين"
                    placeholder="اختار المحافظة"
                    searchPlaceholder="دوّر على المحافظة…"
                    emptyText="مفيش محافظة بالاسم ده."
                  />
                </div>
              </div>

              <Controls>
                <Button variant="ghost" onClick={() => setStep(0)}>
                  <ArrowRight aria-hidden /> رجوع
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setCategoryKey(ANY)
                      setGovernorateKey(ANY)
                      setStep(2)
                    }}
                  >
                    تخطي
                  </Button>
                  <Button size="lg" onClick={() => setStep(2)}>
                    التالي <ArrowLeft aria-hidden />
                  </Button>
                </div>
              </Controls>
            </section>
          ) : null}

          {step === 2 ? (
            <section aria-labelledby="ob-2" className="text-center">
              <span className="inline-flex rounded-xl bg-card p-1 shadow-card ring-1 ring-border">
                <HueDot hue="emerald" icon={<Check aria-hidden />} size="lg" />
              </span>
              <h1 id="ob-2" className="mt-4 text-2xl font-semibold text-foreground sm:text-h2">كله جاهز</h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">كده تقدر تبدأ أول بحث. ده اللي هيحصل:</p>

              <ol className="mx-auto mt-8 max-w-[30rem] divide-y divide-border rounded-xl border border-border bg-card text-start">
                <HowRow n={1} hue="blue" icon={<Search aria-hidden />} title="حدد بتدوّر على إيه وفين" text="تصنيف أو كلمات بحث، والمحافظة والمدينة والحي." />
                <HowRow n={2} hue="amber" icon={<Coins aria-hidden />} title="شوف أقصى تكلفة قبل ما تأكد" text="بتدفع على كل عميل يوصلك، واللي مش بيتسلّم بيرجعلك. وعندك معاينات مجانية تجرّب بيها." />
                <HowRow n={3} hue="emerald" icon={<ListChecks aria-hidden />} title="استلم النتايج واحفظها" text="صدّرها أو احفظها في قوائم وتابع عليها." />
              </ol>

              <div className="mx-auto max-w-[30rem] text-start">
                {!termsAccepted ? (
                  <label className="mt-5 flex cursor-pointer items-start gap-2 text-meta leading-6 text-muted-foreground">
                    <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 rounded accent-primary" />
                    <span>
                      موافق على <Link href="/terms" target="_blank" className="text-primary hover:underline">الشروط</Link> و
                      <Link href="/privacy" target="_blank" className="text-primary hover:underline"> سياسة الخصوصية</Link> و
                      <Link href="/acceptable-use" target="_blank" className="text-primary hover:underline"> الاستخدام المقبول</Link>
                    </span>
                  </label>
                ) : null}

                {error ? (
                  <p role="alert" className="mt-4 rounded-md bg-destructive-soft px-3 py-2 text-meta text-destructive-ink ring-1 ring-inset ring-destructive/20">
                    {error}
                  </p>
                ) : null}
              </div>

              <Controls>
                <Button variant="ghost" onClick={() => setStep(1)} disabled={loading}>
                  <ArrowRight aria-hidden /> رجوع
                </Button>
                <Button size="xl" onClick={finish} disabled={loading || !accept}>
                  {loading ? <Loader2 className="animate-spin" aria-hidden /> : null}
                  {loading ? "لحظة..." : callbackUrl ? "كمّل" : "ابدأ أول بحث"}
                  {!loading ? <ArrowLeft aria-hidden /> : null}
                </Button>
              </Controls>
            </section>
          ) : null}
        </div>
      </main>
    </div>
  )
}

function Controls({ children }: { children: ReactNode }) {
  return <div className="mt-10 flex items-center justify-between gap-2 border-t border-border pt-5">{children}</div>
}

function HowRow({ n, hue, icon, title, text }: { n: number; hue: Hue; icon: ReactNode; title: string; text: string }) {
  return (
    <li className="flex gap-3 p-4">
      <HueDot hue={hue} icon={icon} />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-foreground">
          <span className="text-muted-foreground tabular-nums">{n}. </span>
          {title}
        </span>
        <span className="mt-0.5 block text-meta leading-6 text-muted-foreground">{text}</span>
      </span>
    </li>
  )
}
