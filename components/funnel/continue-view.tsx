"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { AlertCircle, ArrowLeft, Info, ShieldCheck } from "lucide-react"
import { AUTH, ONBOARDING } from "@/content/copy"
import { api, ApiError } from "@/lib/client/api"
import { trackRegistrationPixel } from "@/lib/client/track"
import { defaultSearchTermsFor } from "@/server/taxonomy/categories"
import { clearDraft, isDraftComplete, loadDraft, makeDraft, type CampaignDraft } from "@/lib/client/campaign-draft"
import { Button, buttonVariants } from "@/components/ui/button"
import { Tracker } from "@/components/kit/tracker"
import { cn } from "@/lib/utils"
import { FunnelShell } from "./funnel-shell"

type State =
  | { kind: "working" }
  | { kind: "consent" }
  | { kind: "noDraft" }
  | { kind: "error"; message: string }
  | { kind: "notice"; message: string; builderUrl: string }

const C = ONBOARDING.continue

/** Card used by every non-working state. */
function Panel({ icon, tone = "info", title, children }: { icon: React.ReactNode; tone?: "info" | "danger"; title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-6 text-start shadow-card sm:p-8">
      <span className={cn("flex size-12 items-center justify-center rounded-xl [&>svg]:size-6", tone === "danger" ? "bg-destructive-soft text-destructive-ink" : "bg-accent text-primary")}>{icon}</span>
      <h1 className="mt-4 font-display text-h2 font-bold text-foreground">{title}</h1>
      {children}
    </div>
  )
}

/**
 * First stop after sign-up / sign-in from the funnel: claims the saved plan,
 * applies the draft (completes onboarding, creates the business profile) and
 * moves on — to the payment step for the package the visitor picked, or to
 * the plan. Fires the Meta `CompleteRegistration` pixel once (marketing
 * consent only). The visitor is never asked the questions again.
 */
export function ContinueView({ planId = null, packageKey = null }: { planId?: string | null; packageKey?: string | null } = {}) {
  const router = useRouter()
  // next-auth v4 ignores update() while the session is still loading, so the draft is applied
  // only once the session is known — otherwise the token keeps hasCompletedOnboarding=false
  // and the middleware bounces the new customer back to /start (found by the Phase 7 journey).
  const { status, update, data: session } = useSession()
  const [state, setState] = useState<State>({ kind: "working" })
  const [agree, setAgree] = useState(false)
  const [consentError, setConsentError] = useState(false)
  const draftRef = useRef<CampaignDraft | null>(null)
  const started = useRef(false)

  // Phase 1: browser CompleteRegistration (dedup id shared with the server CAPI event; no-op without consent).
  useEffect(() => {
    if (session?.user?.id) trackRegistrationPixel(session.user.id)
  }, [session?.user?.id])

  const apply = useCallback(
    async (acceptTerms?: boolean) => {
      const d = draftRef.current
      if (!d) return
      setState({ kind: "working" })
      try {
        const res = await api<{ builderUrl: string; resultsUrl: string | null; trialNotice: string | null }>("/api/funnel/apply-draft", {
          body: {
            offer: d.offer,
            businessName: d.businessName,
            seller: d.seller,
            categoryKey: d.categoryKey,
            categoryKeys: d.categoryKeys,
            keywords: d.keywords,
            // Never edited on /start → the type's suggested keywords (same as shown there).
            terms: d.terms ?? defaultSearchTermsFor(d.categoryKeys ?? [d.categoryKey], d.keywords),
            governorateKey: d.governorateKey,
            cityKey: d.cityKey,
            count: d.count,
            ...(planId ? { planId, preview: !packageKey } : {}),
            ...(acceptTerms ? { acceptTerms: true } : {}),
          },
        })
        // Refresh the JWT so the middleware sees the completed onboarding.
        const refreshed = await update().catch(() => null)
        if (!(refreshed as { user?: { hasCompletedOnboarding?: boolean } } | null)?.user?.hasCompletedOnboarding) {
          // One more try (e.g. a slow session fetch); the dashboard re-checks the database anyway.
          await update().catch(() => null)
        }
        clearDraft()
        // From a saved plan: straight to checkout for the chosen package, else the free preview, else the plan.
        if (planId && packageKey) router.replace(`/dashboard/credits?package=${encodeURIComponent(packageKey)}&plan=${planId}#buy`)
        else if (planId && !res.resultsUrl) router.replace(`/dashboard/plans/${planId}`)
        else if (res.resultsUrl) router.replace(res.resultsUrl)
        else if (res.trialNotice) setState({ kind: "notice", message: res.trialNotice, builderUrl: res.builderUrl })
        else router.replace(res.builderUrl)
      } catch (e) {
        if (e instanceof ApiError && e.details?.needsConsent) setState({ kind: "consent" })
        else setState({ kind: "error", message: e instanceof ApiError ? e.message : "حصل خطأ غير متوقع. جرّب تاني." })
      }
    },
    [router, update, planId, packageKey],
  )

  useEffect(() => {
    if (status !== "authenticated" || started.current) return
    started.current = true
    ;(async () => {
      let d = loadDraft()
      if (planId) {
        // Plans made before signing in move to the account (by this browser's plan cookie).
        await api("/api/plans/claim", { body: {} }).catch(() => null)
        // No local draft (other device): rebuild one from the plan's own answers.
        if (!d || !isDraftComplete(d)) {
          const r = await api<{ plan: { answers: { industry: string | null; offer: string; categoryKeys: string[]; customAudience: string | null; governorateKey: string; cityKey: string | null } | null } }>(`/api/plans/${planId}`).catch(() => null)
          const a = r?.plan.answers
          if (a) {
            d = makeDraft({ industry: null, seller: a.industry, offer: a.offer, categoryKey: a.categoryKeys[0] ?? null, categoryKeys: a.categoryKeys.length > 1 ? a.categoryKeys : null, keywords: a.customAudience, governorateKey: a.governorateKey, cityKey: a.cityKey, source: "start", planId })
          }
        }
      }
      if (!d || !isDraftComplete(d)) {
        clearDraft()
        setState({ kind: "noDraft" })
        return
      }
      draftRef.current = d
      void apply()
    })()
  }, [apply, status, planId])

  return (
    <FunnelShell>
      <div className="w-full max-w-[32rem] pt-4 sm:pt-10">
        {state.kind === "working" ? (
          <div role="status" aria-live="polite" className="rounded-xl border bg-card p-6 shadow-card sm:p-8">
            <h1 className="font-display text-h2 font-bold text-foreground">{C.title}</h1>
            <p className="mt-2 text-body text-muted-foreground">{C.body}</p>
            <Tracker
              orientation="vertical"
              className="mt-6"
              steps={[
                { label: C.steps[0], state: "done", meta: C.stepMeta.plan },
                { label: C.steps[1], state: "current", meta: C.stepMeta.account },
                { label: C.steps[2], state: "todo", meta: C.stepMeta.pay },
              ]}
            />
          </div>
        ) : null}

        {state.kind === "notice" ? (
          <Panel icon={<Info aria-hidden />} title={C.noticeTitle}>
            <p role="status" className="mt-2 text-body text-muted-foreground">
              {state.message}
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href={state.builderUrl} className={cn(buttonVariants({ size: "lg" }), "group")}>
                {C.noticeCta} <ArrowLeft aria-hidden className="transition-transform duration-[var(--dur-2)] group-hover:-translate-x-0.5" />
              </Link>
              <Link href="/pricing" className={buttonVariants({ variant: "outline", size: "lg" })}>
                {C.noticePricing}
              </Link>
            </div>
          </Panel>
        ) : null}

        {state.kind === "consent" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (agree) void apply(true)
              else setConsentError(true)
            }}
          >
            <Panel icon={<ShieldCheck aria-hidden />} title={C.consentTitle}>
              <p className="mt-2 text-body text-muted-foreground">{C.consentBody}</p>
              <label className="mt-5 flex min-h-11 cursor-pointer items-start gap-3 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={agree}
                  onChange={(e) => {
                    setAgree(e.target.checked)
                    if (e.target.checked) setConsentError(false)
                  }}
                  aria-invalid={consentError || undefined}
                  className="mt-1 size-5 shrink-0 accent-primary"
                />
                <span>
                  {C.consentLabel} ·{" "}
                  <Link href="/terms" target="_blank" className="font-medium text-primary underline-offset-4 hover:underline">
                    الشروط
                  </Link>{" "}
                  ·{" "}
                  <Link href="/privacy" target="_blank" className="font-medium text-primary underline-offset-4 hover:underline">
                    الخصوصية
                  </Link>
                </span>
              </label>
              {consentError ? (
                <p role="alert" className="mt-2 flex items-start gap-1.5 text-meta text-destructive-ink">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {AUTH.consentRequired}
                </p>
              ) : null}
              <Button type="submit" size="xl" block className="mt-6">
                {C.consentCta} <ArrowLeft aria-hidden />
              </Button>
            </Panel>
          </form>
        ) : null}

        {state.kind === "noDraft" ? (
          <Panel icon={<Info aria-hidden />} title={C.noDraftTitle}>
            <p className="mt-2 text-body text-muted-foreground">{C.noDraftBody}</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href="/start" className={buttonVariants({ size: "lg" })}>
                {C.noDraftCta} <ArrowLeft aria-hidden />
              </Link>
              <Link href="/dashboard" className={buttonVariants({ variant: "outline", size: "lg" })}>
                {C.dashboard}
              </Link>
            </div>
          </Panel>
        ) : null}

        {state.kind === "error" ? (
          <Panel icon={<AlertCircle aria-hidden />} tone="danger" title={state.message}>
            <div role="alert" className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" onClick={() => void apply()}>
                {C.retry}
              </Button>
              <Link href="/start" className={buttonVariants({ variant: "outline", size: "lg" })}>
                {ONBOARDING.steps.summary.edit}
              </Link>
            </div>
          </Panel>
        ) : null}
      </div>
    </FunnelShell>
  )
}
