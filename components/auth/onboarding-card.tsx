"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { ArrowLeft, ArrowRight, Briefcase, Check, Coins, GraduationCap, ListChecks, Loader2, MapPin, Search, Tag } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { AuthBackdrop } from "./auth-layout"
import { HueDot, type Hue } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { api, ApiError } from "@/lib/client/api"
import { cn } from "@/lib/utils"
import { CATEGORIES } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import type { Journey } from "./journey-picker"

const ANY = "__any"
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
  const [categoryKey, setCategoryKey] = useState(ANY)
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
        if (categoryKey !== ANY) q.set("category", categoryKey)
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
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-cream">
      <AuthBackdrop />
      {/* Thin progress bar + logo */}
      <div className="h-[0.1875rem] bg-[#ecebe6]">
        <div
          role="progressbar"
          aria-label="التقدم في خطوات البداية"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={step + 1}
          className="h-full bg-foreground transition-[width] duration-300 motion-reduce:transition-none"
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
              <p className="text-[0.8125rem] text-muted-foreground">{firstName ? `أهلًا ${firstName} 👋` : "أهلًا بيك 👋"}</p>
              <h1 id="ob-0" className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">إنت هنا عشان إيه؟</h1>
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
                        "card-sheen relative flex w-full flex-col items-start gap-4 rounded-xl border bg-white p-5 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40",
                        on ? "border-gradient border-transparent shadow-[0_1px_2px_rgba(24,24,27,0.05),0_20px_44px_-24px_rgba(24,24,27,0.24)]" : "hover-gradient border-border",
                      )}
                    >
                      <HueDot hue={j.hue} icon={j.icon} size="lg" />
                      <span className="min-w-0">
                        <span className="block text-base font-semibold text-foreground">{j.title}</span>
                        <span className="mt-1 block text-[0.8125rem] leading-6 text-muted-foreground">{j.desc}</span>
                      </span>
                      <span
                        aria-hidden
                        className={cn(
                          "absolute left-4 top-4 z-10 flex h-5 w-5 items-center justify-center rounded-full border",
                          on ? "border-foreground bg-foreground text-white" : "border-input bg-white",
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
              <h1 id="ob-1" className="text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
                {isBiz ? "مين العملاء اللي بتستهدفهم؟" : "إيه المجال اللي يناسب مهارتك؟"}
              </h1>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">هنستخدم اختياراتك عشان نجهزلك أول بحث. اختياري — تقدر تغيّرها أو تتخطى الخطوة دي.</p>

              <div className="mt-8 grid gap-3 text-start sm:grid-cols-2">
                <div className="card-sheen rounded-xl border border-border bg-white p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <HueDot hue="amber" icon={<Tag aria-hidden />} size="sm" />
                    <Label htmlFor="ob-category" className="text-[0.8125rem]">{isBiz ? "نوع النشاط" : "مجال الجهات"}</Label>
                  </div>
                  <Select value={categoryKey} onValueChange={setCategoryKey}>
                    <SelectTrigger id="ob-category" className="w-full">
                      <SelectValue placeholder="اختار تصنيف" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ANY}>هحدد بعدين</SelectItem>
                      {CATEGORIES.map((c) => (
                        <SelectItem key={c.key} value={c.key}>
                          {c.ar}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="card-sheen rounded-xl border border-border bg-white p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <HueDot hue="teal" icon={<MapPin aria-hidden />} size="sm" />
                    <Label htmlFor="ob-gov" className="text-[0.8125rem]">المحافظة</Label>
                  </div>
                  <Select value={governorateKey} onValueChange={setGovernorateKey}>
                    <SelectTrigger id="ob-gov" className="w-full">
                      <SelectValue placeholder="اختار المحافظة" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ANY}>هحدد بعدين</SelectItem>
                      {GOVERNORATES.map((g) => (
                        <SelectItem key={g.key} value={g.key}>
                          {g.ar}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
              <span className="inline-flex rounded-[0.75rem] bg-white p-1 shadow-[0_1px_2px_rgba(24,24,27,0.06),0_0_0_1px_rgba(24,24,27,0.06)]">
                <HueDot hue="emerald" icon={<Check aria-hidden />} size="lg" />
              </span>
              <h1 id="ob-2" className="mt-4 text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">كله جاهز</h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">كده تقدر تبدأ أول بحث. ده اللي هيحصل:</p>

              <ol className="card-sheen mx-auto mt-8 max-w-[30rem] divide-y divide-border rounded-xl border border-border bg-white text-start">
                <HowRow n={1} hue="blue" icon={<Search aria-hidden />} title="حدد بتدوّر على إيه وفين" text="تصنيف أو كلمات بحث، والمحافظة والمدينة والحي." />
                <HowRow n={2} hue="amber" icon={<Coins aria-hidden />} title="شوف أقصى تكلفة قبل ما تأكد" text="كريدت لكل نتيجة مؤهلة — واللي مش بيتسلّم بيرجعلك. وعندك معاينات مجانية تجرّب بيها." />
                <HowRow n={3} hue="emerald" icon={<ListChecks aria-hidden />} title="استلم النتايج واحفظها" text="صدّرها أو احفظها في قوائم وتابع عليها." />
              </ol>

              <div className="mx-auto max-w-[30rem] text-start">
                {!termsAccepted ? (
                  <label className="mt-5 flex cursor-pointer items-start gap-2 text-[0.8125rem] leading-6 text-muted-foreground">
                    <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 rounded accent-foreground" />
                    <span>
                      موافق على <Link href="/terms" target="_blank" className="text-foreground hover:underline">الشروط</Link> و
                      <Link href="/privacy" target="_blank" className="text-foreground hover:underline"> سياسة الخصوصية</Link> و
                      <Link href="/acceptable-use" target="_blank" className="text-foreground hover:underline"> الاستخدام المقبول</Link>
                    </span>
                  </label>
                ) : null}

                {error ? (
                  <p role="alert" className="mt-4 rounded-md border border-[#f6cdd6] bg-[#fef5f7] px-3 py-2 text-[0.8125rem] text-[#7c1530]">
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
        <span className="mt-0.5 block text-[0.8125rem] leading-6 text-muted-foreground">{text}</span>
      </span>
    </li>
  )
}
