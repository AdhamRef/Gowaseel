"use client"

import useSWR from "swr"
import { toast } from "sonner"
import { MessageCircle, Phone } from "lucide-react"
import { SkeletonBlock, focusRing } from "@/components/kit"
import { StageCard } from "@/components/kit/stage"
import { DASHBOARD } from "@/content/copy"
import { fetcher } from "@/lib/client/api"
import { cn } from "@/lib/utils"
import { displayPhone, leadContact, useLeadStatus } from "./result-card"
import type { Paged, ResultRow } from "./shared"

const F = DASHBOARD.firstClients
const btn = "inline-flex size-11 shrink-0 items-center justify-center rounded-xl transition-colors"

/** The next clients nobody has called yet, straight from the latest campaign: call or WhatsApp without opening it. */
export function FirstClients({ jobId }: { jobId: string }) {
  const { data, error, mutate } = useSWR<Paged<ResultRow>>(`/api/search/jobs/${jobId}/results?pageSize=50&hasPhone=true`, fetcher, { revalidateOnFocus: false })
  if (error) return null
  const next = data?.items.filter((r) => (r.prospectStatus === "NEW" || r.prospectStatus === "SAVED") && !leadContact(r).locked).slice(0, 3)
  if (next && !next.length) return null
  return (
    <StageCard label={F.title}>
      <p className="font-display text-base font-bold text-foreground">{F.title}</p>
      <ul className="mt-2 divide-y">
        {next
          ? next.map((r) => <ClientRow key={r.resultId} row={r} onChanged={() => void mutate()} />)
          : [0, 1, 2].map((i) => (
              <li key={i} className="py-3">
                <SkeletonBlock className="h-11" />
              </li>
            ))}
      </ul>
      <p className="mt-1 border-t pt-3 text-meta text-muted-foreground">{F.note}</p>
    </StageCard>
  )
}

function ClientRow({ row, onChanged }: { row: ResultRow; onChanged: () => void }) {
  const c = leadContact(row)
  const st = useLeadStatus(row, onChanged)
  const ask = (title: string) => toast(title, { description: F.askBody, action: { label: F.askAction, onClick: () => void st.change("CONTACTED") } })
  return (
    <li className="flex items-center gap-2 py-3">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-foreground">{row.name}</span>
        {c.phone ? (
          <bdi dir="ltr" className="num block text-end text-meta text-muted-foreground">
            {displayPhone(c.phone)}
          </bdi>
        ) : null}
      </span>
      {row.isDemo ? (
        <span className="text-meta text-subtle-foreground">{DASHBOARD.home.demo}</span>
      ) : (
        <>
          {c.whatsapp ? (
            <a href={c.whatsapp} target="_blank" rel="noopener noreferrer" onClick={() => ask(F.askWhatsapp(row.name))} aria-label={`واتساب لـ ${row.name}`} className={cn(btn, "bg-success-soft text-success-ink hover:bg-success/20", focusRing)}>
              <MessageCircle className="size-5" aria-hidden />
            </a>
          ) : null}
          {c.tel ? (
            <a href={c.tel} onClick={() => ask(F.askCall(row.name))} aria-label={`اتصل بـ ${row.name}`} className={cn(btn, "bg-primary text-primary-foreground hover:bg-primary-hover", focusRing)}>
              <Phone className="size-5" aria-hidden />
            </a>
          ) : null}
        </>
      )}
    </li>
  )
}
