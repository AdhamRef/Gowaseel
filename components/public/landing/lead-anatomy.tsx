import { HOME } from "@/content/copy"
import { StatementLine } from "@/components/kit/statement"
import { cn } from "@/components/public/cn"
import { StepNumber } from "./ui"

const R = HOME.value.record

/**
 * One client line, annotated (design-system-b §1.3 «what arrives»): the statement
 * line the buyer really gets, with four numbered callouts. Placeholder kind with a
 * masked name and phone; shown under the «مثال توضيحي — مش بيانات حقيقية» caption.
 */
export function ClientRecord({ className, annotated = true }: { className?: string; annotated?: boolean }) {
  const s = R.sample
  return (
    <div className={className}>
      <div className="overflow-hidden rounded-xl border bg-card shadow-card">
        <ul aria-label={HOME.record.srName}>
          <StatementLine name={s.name} sub={s.sub} source={s.source} date={s.date} channels={["phone", "whatsapp", "maps"]} phone={s.phone} masked={false} />
        </ul>
      </div>
      {annotated ? (
        <ol className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {R.notes.map((n) => (
            <li key={n.n} className="flex items-start gap-3">
              <StepNumber n={n.n} />
              <span className="min-w-0">
                <span className="block font-semibold text-foreground">{n.title}</span>
                <span className="block text-meta text-muted-foreground">{n.body}</span>
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  )
}

/** Compact client line for small mocks (how-it-works step 3). */
export function ClientLineMini({ className }: { className?: string }) {
  const s = R.sample
  return (
    <ul aria-label={HOME.record.srName} className={cn("overflow-hidden rounded-lg border bg-card", className)}>
      <StatementLine name={s.name} sub={s.sub} source={s.source} date={s.date} channels={["phone", "maps"]} phone={s.phone} masked={false} />
    </ul>
  )
}
