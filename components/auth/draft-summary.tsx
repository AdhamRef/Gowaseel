"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Pencil, Sparkles } from "lucide-react"
import { AUTH } from "@/content/copy"
import { isDraftComplete, loadDraft, type CampaignDraft } from "@/lib/client/campaign-draft"
import { draftLabels } from "@/lib/public/illustration"

/** The campaign saved on /start, shown on sign-up / sign-in so the visitor knows nothing is lost. */
export function useCampaignDraft() {
  const [draft, setDraft] = useState<CampaignDraft | null>(null)
  useEffect(() => {
    const d = loadDraft()
    setDraft(d && isDraftComplete(d) ? d : null)
  }, [])
  return draft
}

export function DraftSummary({ draft, mode }: { draft: CampaignDraft; mode: "signup" | "signin" }) {
  const { target, area } = draftLabels(draft)
  return (
    <section aria-label={AUTH.draftEyebrow} className="mb-6 rounded-xl border border-[#EA2264]/25 bg-gradient-to-l from-white to-[#fdf2f8] p-4">
      <p className="flex items-center gap-1.5 text-xs font-bold text-[#C2185B]">
        <Sparkles className="h-3.5 w-3.5" aria-hidden /> {AUTH.draftEyebrow}
      </p>
      <p className="mt-1.5 text-[0.9375rem] font-semibold leading-7 text-foreground">{mode === "signup" ? AUTH.draftLine(target, area) : AUTH.draftSigninLine(target, area)}</p>
      <p className="mt-0.5 truncate text-[0.8125rem] text-muted-foreground">{AUTH.draftOffer(draft.offer)}</p>
      <Link href="/start" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
        <Pencil className="h-3 w-3" aria-hidden /> {AUTH.draftEdit}
      </Link>
    </section>
  )
}
