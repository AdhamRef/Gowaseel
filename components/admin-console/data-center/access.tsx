"use client"

import { useEffect, useMemo, useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { CalendarClock, KeyRound, MapPin, Pencil, Plus, Search, ShieldOff, X } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { getGovernorate } from "@/server/taxonomy/geo"
import { DataTable, EmptyState, ErrorState, LoadingRows, Panel, StatusPill } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { BusinessTypeMultiPicker } from "@/components/inputs/business-type-picker"
import { SearchSelect } from "@/components/inputs/search-select"
import { ChoiceChips } from "@/components/inputs/choice-chips"
import { CountInput } from "@/components/inputs/count-input"
import { ConfirmDialog, errorMessage, initialsOf, useBusy } from "@/components/admin-app/shared"
import { typeName, useGovOptions } from "@/components/data-center/shared"

interface Grant {
  id: string
  userId: string
  categoryKeys: string[]
  governorateKeys: string[]
  leadLimit: number | null
  leadsTaken: number
  expiresAt: string | null
  revokedAt: string | null
  note: string | null
  updatedAt: string
  state: "ACTIVE" | "EXHAUSTED" | "EXPIRED" | "REVOKED"
  remaining: number | null
  user: { id: string; name: string | null; email: string } | null
  grantedBy: { id: string; name: string | null; email: string } | null
}

const STATE: Record<Grant["state"], { label: string; tone: "success" | "warning" | "neutral" | "danger" }> = {
  ACTIVE: { label: "شغّال", tone: "success" },
  EXHAUSTED: { label: "خلّص الحصة", tone: "warning" },
  EXPIRED: { label: "انتهى", tone: "neutral" },
  REVOKED: { label: "اتلغى", tone: "danger" },
}

const scopeText = (keys: string[], name: (k: string) => string, all: string) => (keys.length ? (keys.length <= 3 ? keys.map(name).join("، ") : `${keys.slice(0, 2).map(name).join("، ")} +${keys.length - 2}`) : all)

/** Who can open the data center, what they see, and how many leads they can take. */
export function DcAccess({ canEdit }: { canEdit: boolean }) {
  const { data, error, isLoading, mutate } = useSWR<{ items: Grant[] }>("/api/admin/data-center/grants", fetcher)
  const [editing, setEditing] = useState<Grant | "new" | null>(null)
  const [revoking, setRevoking] = useState<Grant | null>(null)
  const { busy, run } = useBusy()

  const revoke = () =>
    run(async () => {
      if (!revoking) return
      try {
        await api(`/api/admin/data-center/grants/${revoking.id}`, { method: "DELETE" })
        toast.success("اتلغى الوصول — الشركات اللي خدها فاضلة في حسابه")
        setRevoking(null)
        await mutate()
      } catch (e) {
        toast.error(errorMessage(e))
      }
    })

  return (
    <div className="space-y-4">
      <Panel
        title="العملاء اللي عندهم وصول"
        description="العميل بيشوف أسماء الشركات ونوعها ومنطقتها في النطاق اللي تحدده، وبياخد اللي عايزه كحملة في حسابه من غير ما يتخصم كريدت — الحصة هنا هي الحد."
        actions={
          canEdit ? (
            <Button size="sm" className="gap-1.5" onClick={() => setEditing("new")}>
              <Plus className="h-4 w-4" aria-hidden />
              افتح المركز لعميل
            </Button>
          ) : undefined
        }
      >
        {error ? (
          <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
        ) : isLoading || !data ? (
          <LoadingRows rows={4} />
        ) : !data.items.length ? (
          <EmptyState icon={<KeyRound />} title="مفيش عميل عنده وصول لسه" description="افتح المركز لعميل وحدد له الأنواع والمحافظات وعدد الشركات اللي يقدر ياخدها." />
        ) : (
          <DataTable caption="صلاحيات مركز البيانات" head={["العميل", "الأنواع", "المحافظات", "الحصة", "الانتهاء", "الحالة", ""]} className="[&_table]:min-w-[56rem]">
            {data.items.map((g) => {
              const st = STATE[g.state]
              const used = g.leadLimit ? Math.min(100, Math.round((g.leadsTaken / g.leadLimit) * 100)) : null
              return (
                <tr key={g.id}>
                  <td>
                    <span className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cta/15 text-xs font-semibold text-link ring-1 ring-cta/25">{initialsOf(g.user?.name, g.user?.email)}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{g.user?.name || g.user?.email || "مستخدم محذوف"}</span>
                        <span className="block truncate text-xs text-muted-foreground" dir="ltr">
                          {g.user?.email}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td className="max-w-[12rem] truncate">{scopeText(g.categoryKeys, (k) => typeName(k), "كل الأنواع")}</td>
                  <td className="max-w-[12rem] truncate">{scopeText(g.governorateKeys, (k) => getGovernorate(k)?.ar ?? k, "كل المحافظات")}</td>
                  <td className="min-w-[9rem]">
                    <span className="text-sm tabular-nums">
                      <span className="font-semibold">{formatNumber(g.leadsTaken)}</span>
                      {g.leadLimit != null ? ` / ${formatNumber(g.leadLimit)}` : " · من غير حد"}
                    </span>
                    {used != null ? (
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
                        <span className="block h-full rounded-full bg-cta" style={{ width: `${used}%` }} />
                      </span>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap text-xs text-muted-foreground">{g.expiresAt ? formatDate(g.expiresAt, false) : "من غير انتهاء"}</td>
                  <td>
                    <StatusPill label={st.label} tone={st.tone} dot />
                  </td>
                  <td className="whitespace-nowrap text-end">
                    {canEdit ? (
                      <span className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" className="gap-1" onClick={() => setEditing(g)}>
                          <Pencil className="h-3.5 w-3.5" aria-hidden />
                          {g.state === "REVOKED" ? "افتح تاني" : "عدّل"}
                        </Button>
                        {g.state !== "REVOKED" ? (
                          <Button size="sm" variant="ghost" className="gap-1 text-rose-300 hover:text-rose-200" onClick={() => setRevoking(g)}>
                            <ShieldOff className="h-3.5 w-3.5" aria-hidden />
                            الغِ
                          </Button>
                        ) : null}
                      </span>
                    ) : null}
                  </td>
                </tr>
              )
            })}
          </DataTable>
        )}
      </Panel>
      {editing ? (
        <GrantDialog
          grant={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null)
            await mutate()
          }}
        />
      ) : null}
      <ConfirmDialog
        open={!!revoking}
        onOpenChange={(o) => !o && setRevoking(null)}
        title="تلغي وصول العميل ده؟"
        description={<>مش هيقدر يفتح مركز البيانات تاني. الشركات اللي خدها قبل كده هتفضل في حسابه. تقدر تفتحهوله تاني في أي وقت.</>}
        confirmLabel="الغِ الوصول"
        destructive
        busy={busy}
        onConfirm={revoke}
      />
    </div>
  )
}

const EXPIRY = [
  { v: "none", label: "من غير انتهاء" },
  { v: "7", label: "أسبوع" },
  { v: "30", label: "شهر" },
  { v: "90", label: "3 شهور" },
  { v: "365", label: "سنة" },
] as const
type Expiry = (typeof EXPIRY)[number]["v"] | "keep"

interface UserHit {
  id: string
  name: string | null
  email: string
}

function GrantDialog({ grant, onClose, onSaved }: { grant: Grant | null; onClose: () => void; onSaved: () => Promise<void> }) {
  const [user, setUser] = useState<UserHit | null>(grant?.user ?? null)
  const [types, setTypes] = useState<string[]>(grant?.categoryKeys ?? [])
  const [govs, setGovs] = useState<string[]>(grant?.governorateKeys ?? [])
  const [limited, setLimited] = useState(grant ? grant.leadLimit != null : true)
  const [limit, setLimit] = useState(grant?.leadLimit ?? 200)
  const [expiry, setExpiry] = useState<Expiry>(grant?.expiresAt && grant.state !== "EXPIRED" ? "keep" : "none")
  const [note, setNote] = useState(grant?.note ?? "")
  const { busy, run } = useBusy()
  const govGroups = useGovOptions()

  const scopeKey = JSON.stringify({ categoryKeys: types, governorateKeys: govs })
  const { data: preview } = useSWR<{ shareable: number; all: number }>(["dc-preview", scopeKey], () => api("/api/admin/data-center/grants/preview", { body: JSON.parse(scopeKey) }), { keepPreviousData: true })

  const expiresAt = useMemo(() => {
    if (expiry === "keep") return grant?.expiresAt ?? null
    if (expiry === "none") return null
    return new Date(Date.now() + Number(expiry) * 86400_000).toISOString()
  }, [expiry, grant])

  const save = () =>
    run(async () => {
      if (!user) return toast.error("اختار العميل الأول")
      try {
        await api("/api/admin/data-center/grants", {
          body: { userId: user.id, categoryKeys: types, governorateKeys: govs, leadLimit: limited ? limit : null, expiresAt, note: note.trim() || null },
        })
        toast.success(grant ? "اتحفظت التعديلات" : "اتفتح مركز البيانات للعميل")
        await onSaved()
      } catch (e) {
        toast.error(errorMessage(e))
      }
    })

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent dir="rtl" className="max-h-[92dvh] overflow-y-auto rounded-2xl sm:max-w-2xl">
        <DialogHeader className="text-start sm:text-start">
          <DialogTitle>{grant ? "عدّل وصول العميل" : "افتح مركز البيانات لعميل"}</DialogTitle>
          <DialogDescription>حدد النطاق اللي يشوفه، وعدد الشركات اللي يقدر ياخدها. الشركات اللي عنده بالفعل مش بتتحسب.</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <section className="space-y-2">
            <Label className="text-sm font-semibold">العميل</Label>
            {user ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/70 px-3 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{user.name || user.email}</span>
                  <span className="block truncate text-xs text-muted-foreground" dir="ltr">
                    {user.email}
                  </span>
                </span>
                {!grant ? (
                  <Button size="sm" variant="ghost" onClick={() => setUser(null)} aria-label="غيّر العميل">
                    <X className="h-4 w-4" aria-hidden />
                  </Button>
                ) : null}
              </div>
            ) : (
              <UserFinder onPick={setUser} />
            )}
          </section>

          <section className="space-y-2">
            <Label className="text-sm font-semibold">أنواع النشاط</Label>
            <p className="text-xs text-muted-foreground">سيبها فاضية عشان يشوف كل الأنواع. اختيار نوع بيشمل الأنواع الفرعية بتاعته.</p>
            <BusinessTypeMultiPicker value={types} onChange={setTypes} max={40} />
          </section>

          <section className="space-y-2">
            <Label className="text-sm font-semibold">المحافظات</Label>
            <p className="text-xs text-muted-foreground">سيبها فاضية عشان يشوف كل المحافظات.</p>
            {govs.length ? (
              <ul className="flex flex-wrap gap-1.5" aria-label="المحافظات المختارة">
                {govs.map((k) => (
                  <li key={k}>
                    <button type="button" onClick={() => setGovs(govs.filter((x) => x !== k))} className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium hover:bg-muted" aria-label={`شيل ${getGovernorate(k)?.ar ?? k}`}>
                      <MapPin className="h-3 w-3" aria-hidden />
                      {getGovernorate(k)?.ar ?? k}
                      <X className="h-3 w-3" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <SearchSelect
              value={null}
              onChange={(v) => v && !govs.includes(v) && setGovs([...govs, v])}
              groups={govGroups.map((g) => ({ ...g, options: g.options.filter((o) => !govs.includes(o.value)) }))}
              placeholder={govs.length ? "ضيف محافظة تانية" : "كل المحافظات — أو اختار محافظة"}
              searchPlaceholder="دوّر في المحافظات…"
              emptyText="مفيش محافظة بالاسم ده."
              ariaLabel="ضيف محافظة"
              triggerClassName="h-10 rounded-xl"
            />
          </section>

          <div className="rounded-xl border border-dashed border-input bg-secondary/40 px-4 py-3 text-sm" aria-live="polite">
            {preview ? (
              <>
                النطاق ده فيه <span className="font-semibold tabular-nums">{formatNumber(preview.shareable)}</span> شركة العميل يقدر يشوفها
                {preview.all > preview.shareable ? <span className="text-muted-foreground"> (من {formatNumber(preview.all)} — الباقي حقوق مصدره مش بتسمح بالمشاركة)</span> : null}.
              </>
            ) : (
              "بنحسب عدد الشركات…"
            )}
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="dc-limited" className="text-sm font-semibold">
                حد أقصى للشركات اللي ياخدها
              </Label>
              <Switch id="dc-limited" checked={limited} onCheckedChange={setLimited} />
            </div>
            {limited ? (
              <CountInput id="dc-limit" value={limit} onChange={setLimit} presets={[50, 100, 200, 500, 1000]} min={1} max={100000} unit="شركة" label="الحد الأقصى" />
            ) : (
              <p className="text-xs text-muted-foreground">من غير حد: ياخد أي عدد من النطاق (كل مرة لحد 500 شركة).</p>
            )}
            {grant && grant.leadsTaken ? <p className="text-xs text-muted-foreground">خد لحد دلوقتي {formatNumber(grant.leadsTaken)} شركة — بيتحسبوا من الحد.</p> : null}
          </section>

          <section className="space-y-2">
            <Label className="flex items-center gap-1.5 text-sm font-semibold">
              <CalendarClock className="h-4 w-4 text-muted-foreground" aria-hidden />
              مدة الوصول
            </Label>
            <ChoiceChips
              value={expiry === "keep" ? null : expiry}
              onChange={(v) => setExpiry(v)}
              options={EXPIRY.map((e) => ({ v: e.v, label: e.label }))}
              label="مدة الوصول"
              size="sm"
            />
            <p className="text-xs text-muted-foreground">{expiresAt ? `ينتهي ${formatDate(expiresAt, false)}` : "مفتوح لحد ما تلغيه."}</p>
          </section>

          <section className="space-y-2">
            <Label htmlFor="dc-note" className="text-sm font-semibold">
              ملاحظة داخلية (اختياري)
            </Label>
            <Textarea id="dc-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} placeholder="مثلًا: عميل باقة Pro — اتفقنا على 500 شركة مطاعم" />
          </section>
        </div>

        <DialogFooter className="gap-2 sm:justify-start">
          <Button onClick={save} disabled={busy || !user}>
            {busy ? "بنحفظ…" : grant ? "احفظ" : "افتح المركز"}
          </Button>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            رجوع
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function UserFinder({ onPick }: { onPick: (u: UserHit) => void }) {
  const [q, setQ] = useState("")
  const [term, setTerm] = useState("")
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 300)
    return () => clearTimeout(t)
  }, [q])
  const { data, isLoading } = useSWR<{ items: UserHit[] }>(term.length >= 2 ? `/api/admin/users?q=${encodeURIComponent(term)}` : null, fetcher)
  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="دوّر بالإيميل أو الاسم…" aria-label="دوّر على العميل" className="h-10 rounded-xl ps-9" />
      </div>
      {term.length >= 2 ? (
        <ul className="max-h-48 divide-y divide-border overflow-y-auto rounded-xl border border-border" aria-label="نتايج البحث">
          {isLoading ? <li className="px-3 py-2.5 text-sm text-muted-foreground">بندوّر…</li> : null}
          {data?.items.map((u) => (
            <li key={u.id}>
              <button type="button" onClick={() => onPick(u)} className="block w-full px-3 py-2 text-start hover:bg-muted">
                <span className="block truncate text-sm font-semibold">{u.name || u.email}</span>
                <span className="block truncate text-xs text-muted-foreground" dir="ltr">
                  {u.email}
                </span>
              </button>
            </li>
          ))}
          {data && !data.items.length ? <li className="px-3 py-2.5 text-sm text-muted-foreground">مفيش حد بالاسم ده.</li> : null}
        </ul>
      ) : null}
    </div>
  )
}
