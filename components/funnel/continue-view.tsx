"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { AlertCircle, ArrowLeft, Info, Loader2, ShieldCheck } from "lucide-react"
import { ONBOARDING } from "@/content/copy"
import { api, ApiError } from "@/lib/client/api"
import { defaultSearchTermsFor } from "@/server/taxonomy/categories"
import { clearDraft, isDraftComplete, loadDraft, makeDraft, type CampaignDraft } from "@/lib/client/campaign-draft"
import { BTN_PRIMARY as PRIMARY_CTA, BTN_SECONDARY as SECONDARY_CTA } from "@/components/public/landing/ui"
import { FunnelShell } from "./funnel-shell"

type State =
  | { kind: "working" }
  | { kind: "consent" }
  | { kind: "noDraft" }
  | { kind: "error"; message: string }
  | { kind: "notice"; message: string; builderUrl: string }

const C = ONBOARDING.continue

/**
 * First stop after sign-up / sign-in from the funnel: applies the saved draft
 * (completes onboarding, creates the business profile, starts the free
 * preview) and opens the preview's results. If no preview could start, the
 * reason is shown before the builder. The visitor is never asked again.
 */
export function ContinueView({ planId = null, packageKey = null }: { planId?: string | null; packageKey?: string | null } = {}) {
  const router = useRouter()
  // next-auth v4 ignores update() while the session is still loading, so the draft is applied
  // only once the session is known — otherwise the token keeps hasCompletedOnboarding=false
  // and the middleware bounces the new customer back to /start (found by the Phase 7 journey).
  const { status, update } = useSession()
  const [state, setState] = useState<State>({ kind: "working" })
  const [agree, setAgree] = useState(false)
  const draftRef = useRef<CampaignDraft | null>(null)
  const started = useRef(false)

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
      <div className="w-full max-w-lg pt-6 text-center sm:pt-12">
        {state.kind === "working" ? (
          <div role="status" aria-live="polite">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-mk-plum motion-reduce:animate-none" aria-hidden />
            <h1 className="mt-6 text-2xl font-extrabold text-mk-ink">{C.title}</h1>
            <p className="mt-3 text-base leading-8 text-mk-body">{C.body}</p>
          </div>
        ) : null}

        {state.kind === "notice" ? (
          <div role="status" className="rounded-mk-card border border-white/[0.07] bg-card p-6 text-start shadow-mk-card sm:p-8">
            <Info className="h-8 w-8 text-mk-plum" aria-hidden />
            <h1 className="mt-4 text-2xl font-extrabold text-mk-ink">{C.noticeTitle}</h1>
            <p className="mt-2 text-base leading-8 text-mk-body">{state.message}</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href={state.builderUrl} className={`${PRIMARY_CTA} h-12 px-6 text-base`}>
                {C.noticeCta} <ArrowLeft className="h-4 w-4" aria-hidden />
              </Link>
              <Link href="/pricing" className={`${SECONDARY_CTA} h-12 px-5 text-base`}>
                {C.noticePricing}
              </Link>
            </div>
          </div>
        ) : null}

        {state.kind === "consent" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (agree) void apply(true)
            }}
            className="rounded-mk-card border border-white/[0.07] bg-card p-6 text-start shadow-mk-card sm:p-8"
          >
            <ShieldCheck className="h-9 w-9 text-mk-plum" aria-hidden />
            <h1 className="mt-4 text-2xl font-extrabold text-mk-ink">{C.consentTitle}</h1>
            <p className="mt-2 text-base leading-8 text-mk-body">{C.consentBody}</p>
            <label className="mt-5 flex cursor-pointer items-start gap-3 text-[0.9375rem] leading-7 text-mk-ink">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1.5 h-4 w-4 accent-mk-plum" />
              <span>
                {C.consentLabel} ·{" "}
                <Link href="/terms" target="_blank" className="text-mk-pink-ink underline-offset-2 hover:underline">
                  الشروط
                </Link>{" "}
                ·{" "}
                <Link href="/privacy" target="_blank" className="text-mk-pink-ink underline-offset-2 hover:underline">
                  الخصوصية
                </Link>
              </span>
            </label>
            <button type="submit" disabled={!agree} className={`${PRIMARY_CTA} mt-6 w-full px-6 py-3.5 text-base disabled:cursor-not-allowed disabled:opacity-50`}>
              {C.consentCta} <ArrowLeft className="h-4 w-4" aria-hidden />
            </button>
          </form>
        ) : null}

        {state.kind === "noDraft" ? (
          <div>
            <h1 className="text-2xl font-extrabold text-mk-ink">{C.noDraftTitle}</h1>
            <p className="mt-3 text-base leading-8 text-mk-body">{C.noDraftBody}</p>
            <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Link href="/start" className={`${PRIMARY_CTA} px-6 py-3.5 text-base`}>
                {C.noDraftCta} <ArrowLeft className="h-4 w-4" aria-hidden />
              </Link>
              <Link href="/dashboard" className={`${SECONDARY_CTA} px-5 py-3 text-base`}>
                لوحة التحكم
              </Link>
            </div>
          </div>
        ) : null}

        {state.kind === "error" ? (
          <div role="alert">
            <AlertCircle className="mx-auto h-10 w-10 text-red-400" aria-hidden />
            <h1 className="mt-4 text-xl font-bold text-mk-ink">{state.message}</h1>
            <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <button type="button" onClick={() => void apply()} className={`${PRIMARY_CTA} px-6 py-3 text-base`}>
                {C.retry}
              </button>
              <Link href="/start" className={`${SECONDARY_CTA} px-5 py-3 text-base`}>
                {ONBOARDING.steps.summary.edit}
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </FunnelShell>
  )
}
