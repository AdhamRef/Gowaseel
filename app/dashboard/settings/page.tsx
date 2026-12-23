"use client"

import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import Link from "next/link"
import useSWR from "swr"
import { signOut } from "next-auth/react"
import { toast } from "sonner"
import { AlertCircle, Bell, Download, MessageCircle, ShieldCheck, UserRound } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, SkeletonBlock, focusRing } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { FIELD_ERROR, FIELD_HELP, FIELD_OPTIONAL } from "@/components/ui/field"
import { cn } from "@/lib/utils"
import { AUTH } from "@/content/copy/auth"
import { maskEgyptMobile, normalizeEgyptMobile } from "@/lib/whatsapp"
import { ConfirmDialog, errorMessage, useMe } from "@/components/dashboard-app/shared"

interface NotificationItem {
  id: string
  type: string
  title: string
  body: string
  link: string | null
  readAt: string | null
  createdAt: string
}

interface WhatsappPref {
  phone: string | null
  optIn: boolean
}

/** Only allow same-site relative links from notifications. */
function safeLink(l: string | null) {
  return l && l.startsWith("/") && !l.startsWith("//") ? l : null
}

type SectionKey = "profile" | "notifications" | "privacy"

const SECTIONS: { key: SectionKey; label: string; icon: ReactNode }[] = [
  { key: "profile", label: "حسابك", icon: <UserRound aria-hidden /> },
  { key: "notifications", label: "الإشعارات", icon: <Bell aria-hidden /> },
  { key: "privacy", label: "الخصوصية", icon: <ShieldCheck aria-hidden /> },
]

/** One form row: label + hint on the start column, the control on the end (≥md). */
function Row({ label, hint, children, htmlFor }: { label: ReactNode; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="grid gap-2 border-b border-border px-5 py-5 last:border-b-0 sm:px-6 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-6">
      <div className="min-w-0">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="text-sm font-semibold text-foreground">
            {label}
          </label>
        ) : (
          <p className="text-sm font-semibold text-foreground">{label}</p>
        )}
        {hint ? <p className="mt-0.5 text-meta text-muted-foreground">{hint}</p> : null}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

/** Optional WhatsApp number (docs/PHASE1_API.md §3): payment + «حملتك جاهزة» messages only. */
function WhatsappRow() {
  const pref = useSWR<{ whatsapp?: WhatsappPref }>("/api/me", fetcher)
  const current = pref.data?.whatsapp
  const [phone, setPhone] = useState("")
  const [optIn, setOptIn] = useState(false)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!current) return
    setOptIn(current.optIn)
    setEditing(!current.phone)
  }, [current])

  async function save(e: FormEvent) {
    e.preventDefault()
    const raw = phone.trim()
    // PATCH replaces both fields, so the number is always sent (removing it is its own button).
    if (!raw) return setError(optIn ? AUTH.whatsappRequired : AUTH.whatsappInvalid)
    if (!normalizeEgyptMobile(raw)) return setError(AUTH.whatsappInvalid)
    setError(null)
    setSaving(true)
    try {
      await api("/api/me", { method: "PATCH", body: { phone: raw, whatsappOptIn: optIn } })
      await pref.mutate()
      setPhone("")
      setEditing(false)
      toast.success(optIn ? "حفظنا رقمك. هنبعتلك بخصوص الدفع وجاهزية حملتك بس." : "حفظنا اختيارك.")
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    setSaving(true)
    try {
      await api("/api/me", { method: "PATCH", body: { phone: null, whatsappOptIn: false } })
      await pref.mutate()
      toast.success("شلنا رقم الواتساب.")
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Row
      label={
        <>
          {AUTH.whatsappLabel} <span className={FIELD_OPTIONAL}>(اختياري)</span>
        </>
      }
      hint="رسايل الدفع و«حملتك جاهزة» بس. مش هنستخدمه في أي حاجة تانية."
      htmlFor="wa-phone"
    >
      {!pref.data ? (
        <SkeletonBlock className="h-12 max-w-sm" />
      ) : current?.phone && !editing ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex h-11 items-center gap-2 rounded-lg bg-muted px-3 text-sm font-semibold text-foreground">
            <MessageCircle className="size-4 text-success" aria-hidden />
            <bdi dir="ltr" className="num">
              {maskEgyptMobile(current.phone)}
            </bdi>
          </span>
          <span className={cn("text-meta", current.optIn ? "text-success-ink" : "text-muted-foreground")}>{current.optIn ? "الرسايل شغالة" : "الرسايل مقفولة"}</span>
          <span className="flex-1" />
          <Button type="button" variant="outline" onClick={() => setEditing(true)}>
            غيّر
          </Button>
          <Button type="button" variant="ghost" disabled={saving} onClick={() => void remove()}>
            شيل الرقم
          </Button>
        </div>
      ) : (
        <form onSubmit={save} className="max-w-md space-y-3" noValidate>
          <Input
            id="wa-phone"
            type="tel"
            inputMode="tel"
            dir="ltr"
            autoComplete="tel"
            fieldSize="lg"
            placeholder="010 1234 5678"
            className="num text-start"
            value={phone}
            aria-invalid={!!error}
            aria-describedby="wa-help"
            onChange={(e) => {
              setPhone(e.target.value)
              setError(null)
            }}
          />
          {error ? (
            <p role="alert" className={FIELD_ERROR}>
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
            </p>
          ) : (
            <p id="wa-help" className={FIELD_HELP}>
              موبايل مصري: 010 أو 011 أو 012 أو 015.
            </p>
          )}
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm text-foreground">
            <Checkbox className="mt-1" checked={optIn} onCheckedChange={(v) => setOptIn(v === true)} />
            <span>{AUTH.whatsappOptInLabel}</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={saving}>
              احفظ
            </Button>
            {current?.phone ? (
              <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                إلغاء
              </Button>
            ) : null}
          </div>
        </form>
      )}
    </Row>
  )
}

export default function SettingsPage() {
  const me = useMe()
  const notes = useSWR<{ items: NotificationItem[]; unread: number }>("/api/notifications", fetcher)
  const [section, setSection] = useState<SectionKey>("profile")
  const [marking, setMarking] = useState(false)
  const [confirmEmail, setConfirmEmail] = useState("")
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Deep links (#notifications, #privacy) open the matching section.
  useEffect(() => {
    const sync = () => {
      const h = window.location.hash.replace("#", "")
      if (SECTIONS.some((s) => s.key === h)) setSection(h as SectionKey)
    }
    sync()
    window.addEventListener("hashchange", sync)
    return () => window.removeEventListener("hashchange", sync)
  }, [])

  function pick(k: SectionKey) {
    setSection(k)
    window.history.replaceState(null, "", `#${k}`)
  }

  async function markRead(ids?: string[]) {
    setMarking(true)
    try {
      await api("/api/notifications/read", { body: ids ? { ids } : {} })
      notes.mutate()
      me.mutate()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setMarking(false)
    }
  }

  const email = me.data?.user.email ?? ""
  const emailMatches = !!email && confirmEmail.trim().toLowerCase() === email.toLowerCase()

  function askDelete(e: FormEvent) {
    e.preventDefault()
    if (emailMatches) setDeleteOpen(true)
  }

  async function doDelete() {
    setDeleting(true)
    try {
      await api("/api/account/delete", { body: { confirmEmail: confirmEmail.trim() } })
      toast.success("حسابك اتمسح.")
      await signOut({ callbackUrl: "/" })
    } catch (e) {
      toast.error(errorMessage(e))
      setDeleting(false)
    }
  }

  const unread = notes.data?.unread ?? 0

  return (
    <Page>
      <PageHeader title="الإعدادات" description="بيانات حسابك، الإشعارات، وتحكّمك في بياناتك." />

      <div className="grid gap-6 md:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
        {/* Sub-nav: vertical on ≥md, scrollable row on mobile */}
        <nav aria-label="أقسام الإعدادات" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:overflow-visible md:px-0">
          <ul className="flex gap-1 md:sticky md:top-20 md:flex-col">
            {SECTIONS.map((s) => {
              const on = s.key === section
              return (
                <li key={s.key} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => pick(s.key)}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "relative flex h-11 w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-3 text-start text-sm transition-colors duration-[var(--dur-1)] [&_svg]:size-5",
                      focusRing,
                      on
                        ? "bg-accent font-semibold text-accent-foreground md:before:absolute md:before:inset-y-2 md:before:start-0 md:before:w-[3px] md:before:rounded-full md:before:bg-primary"
                        : "text-muted-foreground hover:bg-canvas hover:text-foreground",
                    )}
                  >
                    {s.icon}
                    <span className="flex-1">{s.label}</span>
                    {s.key === "notifications" && unread > 0 ? (
                      <span className="num inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">{formatNumber(unread)}</span>
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="min-w-0 space-y-6">
          {section === "profile" ? (
            <Panel id="profile" title="حسابك" description="بياناتك ورقم الواتساب." padded={false}>
              {me.error ? (
                <div className="p-5">
                  <ErrorState message={errorMessage(me.error)} onRetry={() => me.mutate()} />
                </div>
              ) : !me.data ? (
                <div className="p-5">
                  <SkeletonBlock className="h-16" />
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3 border-b border-border px-5 py-5 sm:px-6">
                    <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-base font-semibold text-primary">
                      {(me.data.user.name || me.data.user.email).trim().charAt(0).toUpperCase() || "؟"}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-foreground">{me.data.user.name ?? "حسابك"}</p>
                      <p className="truncate text-meta text-muted-foreground">
                        <bdi dir="ltr">{me.data.user.email}</bdi>
                      </p>
                      <p className="text-meta text-subtle-foreground">بتدخل بالإيميل ده وبتوصلك عليه التحديثات.</p>
                    </div>
                  </div>
                  <WhatsappRow />
                </>
              )}
            </Panel>
          ) : null}

          {section === "notifications" ? (
            <Panel
              id="notifications"
              title="الإشعارات"
              description="تحديثات حملاتك والدفع."
              padded={false}
              actions={
                unread > 0 ? (
                  <Button variant="outline" size="sm" disabled={marking} onClick={() => markRead()}>
                    اعتبرها كلها اتقرت
                  </Button>
                ) : null
              }
            >
              {notes.error ? (
                <div className="p-5">
                  <ErrorState message={errorMessage(notes.error)} onRetry={() => notes.mutate()} />
                </div>
              ) : !notes.data ? (
                <div className="p-5">
                  <LoadingRows rows={3} />
                </div>
              ) : notes.data.items.length === 0 ? (
                <div className="p-5">
                  <EmptyState title="مفيش إشعارات لسه" description="أول ما حملتك تبدأ أو التحويل يتأكد، هتلاقي التحديث هنا." icon={<Bell />} preview />
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {notes.data.items.map((n) => {
                    const href = safeLink(n.link)
                    return (
                      <li key={n.id} className={cn("flex flex-wrap items-start justify-between gap-2 px-5 py-4 sm:px-6", !n.readAt && "bg-accent/50")}>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-foreground">
                            {!n.readAt ? <span className="me-2 inline-block size-2 rounded-full bg-primary align-middle" aria-label="جديد" /> : null}
                            {n.title}
                          </p>
                          <p className="mt-0.5 whitespace-pre-line text-sm text-muted-foreground">{n.body}</p>
                          <p className="mt-1 text-meta text-subtle-foreground">
                            {formatDate(n.createdAt)}
                            {href ? (
                              <>
                                {" · "}
                                <Link href={href} className={cn("rounded-sm font-semibold text-primary hover:underline", focusRing)}>
                                  افتح
                                </Link>
                              </>
                            ) : null}
                          </p>
                        </div>
                        {!n.readAt ? (
                          <Button variant="ghost" size="sm" disabled={marking} onClick={() => markRead([n.id])}>
                            اتقرت
                          </Button>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              )}
            </Panel>
          ) : null}

          {section === "privacy" ? (
            <>
              <Panel id="privacy" title="الخصوصية وبياناتك" description="إزاي بنتعامل مع بياناتك، وتقدر تنزّل نسخة منها." padded={false}>
                <Row label="بنحتفظ بإيه؟">
                  <ul className="list-disc space-y-1 ps-5 text-sm text-foreground marker:text-subtle-foreground">
                    <li>بيانات حسابك وحملاتك وقوايمك وسجل رصيدك والدفع، عشان نقدّملك الخدمة.</li>
                    <li>صور إثبات التحويل بيشوفها اللي بيراجع الدفع بس، ومش بتظهر لأي حد تاني.</li>
                    <li>استخدم قايمة عملاءك للتواصل المهني بس: مفيش سبام ولا رسايل جماعية مزعجة.</li>
                  </ul>
                </Row>
                <Row label="نسخة من بياناتك">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button asChild variant="outline">
                      <a href="/api/account/export" download>
                        <Download aria-hidden /> نزّل بياناتي
                      </a>
                    </Button>
                    <Button asChild variant="ghost">
                      <Link href="/privacy">سياسة الخصوصية</Link>
                    </Button>
                  </div>
                </Row>
              </Panel>

              <section aria-labelledby="danger-title" className="rounded-2xl border border-destructive/30 bg-card shadow-card">
                <div className="border-b border-destructive/20 bg-destructive-soft px-5 py-3 sm:px-6">
                  <h2 id="danger-title" className="text-base font-semibold text-destructive-ink">
                    مسح الحساب
                  </h2>
                  <p className="mt-0.5 text-meta text-destructive-ink">الخطوة دي مينفعش ترجع فيها.</p>
                </div>
                <Row label="اكتب إيميلك للتأكيد" htmlFor="confirm-email">
                  <p className="text-sm text-foreground">
                    مسح الحساب نهائي. بياناتك الشخصية وقوايمك وإشعاراتك هتتمسح، ورصيدك المتبقي والوصول للكورس هيضيعوا. سجلات الدفع والرصيد بتفضل محفوظة من غير بياناتك الشخصية لأغراض المحاسبة.
                  </p>
                  <form onSubmit={askDelete} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Input id="confirm-email" type="email" dir="ltr" autoComplete="off" value={confirmEmail} onChange={(e) => setConfirmEmail(e.target.value)} className="sm:max-w-xs" />
                    <Button type="submit" variant="destructive" disabled={!emailMatches || deleting}>
                      امسح حسابي
                    </Button>
                  </form>
                </Row>
              </section>
            </>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="متأكد إنك عايز تمسح حسابك؟"
        description="الخطوة دي مينفعش ترجع فيها."
        confirmLabel="أيوه، امسح نهائيًا"
        destructive
        busy={deleting}
        onConfirm={doDelete}
      />
    </Page>
  )
}
