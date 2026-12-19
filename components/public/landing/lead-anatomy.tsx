import { Globe, Mail, MapPin, Phone } from "lucide-react"
import { HOME } from "@/content/copy"
import { cn } from "@/lib/utils"
import { ExampleBadge } from "./ui"

/**
 * One client as it arrives in a campaign — compact, neutral and labelled
 * (blurred placeholder name, masked phone). Used in the "How it works" step 3.
 */
export function ClientRecord({ className }: { className?: string }) {
  const r = HOME.record
  return (
    <div className={cn("rounded-xl bg-white p-3 text-start shadow-sm ring-1 ring-mk-line", className)}>
      <div className="flex items-center gap-2.5">
        <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-mk-plum/15 to-mk-pink/20 text-xs font-bold text-mk-plum">
          م
        </span>
        <span className="min-w-0 flex-1">
          <span aria-hidden className="block select-none truncate text-xs font-bold text-mk-ink blur-[3px]">
            {r.name}
          </span>
          <span className="sr-only">{r.srName}</span>
          <span className="flex items-center gap-1 text-[0.6875rem] text-mk-muted">
            <MapPin className="h-3 w-3" aria-hidden /> {r.area}
          </span>
        </span>
        <span className="whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-[0.625rem] font-bold text-emerald-700">{r.status}</span>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-mk-line pt-2.5">
        <span className="flex items-center gap-1.5 text-[0.6875rem] text-mk-body">
          <Phone className="h-3 w-3 text-mk-plum" aria-hidden />
          <span dir="ltr" className="tabular-nums">
            {r.phone}
          </span>
          <Globe className="ms-1 h-3 w-3 text-mk-plum" aria-hidden />
          <Mail className="h-3 w-3 text-mk-line" aria-hidden />
        </span>
        <ExampleBadge className="px-2 py-0.5 text-[0.625rem]" />
      </div>
    </div>
  )
}
