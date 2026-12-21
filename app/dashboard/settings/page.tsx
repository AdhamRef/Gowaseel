"use client"

import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import Link from "next/link"
import useSWR from "swr"
import { signOut } from "next-auth/react"
import { toast } from "sonner"
import { Bell, Download, Settings, ShieldCheck, UserRound } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { EmptyState, ErrorState, HueDot, LoadingRows, Page, PageHeader, Panel, SkeletonBlock, focusRing, type Hue } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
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

/** Only allow same-site relative links from notifications. */
function safeLink(l: string | null) {
  return l && l.startsWith("/") && !l.startsWith("//") ? l : null
}

type SectionKey = "profile" | "notifications" | "privacy"

const SECTIONS: { key: SectionKey; label: string; icon: ReactNode; hue: Hue }[] = [
  { key: "profile", label: "الملف الشخصي", icon: <UserRound aria-hidden />, hue: "blue" },
  { key: "notifications", label: "الإشعارات", icon: <Bell aria-hidden />, hue: "amber" },
  { key: "privacy", label: "الخصوصية والبيانات", icon: <ShieldCheck aria-hidden />, hue: "emerald" },
]

/** One form row: label + hint on the start column, the control on the end (≥md). */
function Row({ label, hint, children, htmlFor }: { label: ReactNode; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="grid gap-2 border-b border-border px-4 py-4 last:border-b-0 md:grid-cols-[200px_minmax(0,1fr)] md:gap-6">
      <div className="min-w-0">
        {htmlFor ? (
          <Label htmlFor={htmlFor} className="text-[0.8125rem] font-medium text-foreground">
            {label}
          </Label>
        ) : (
          <p className="text-[0.8125rem] font-medium text-foreground">{label}</p>
        )}
        {hint ? <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{hint}</p> : null}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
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
      toast.success("حسابك اتمسح")
      await signOut({ callbackUrl: "/" })
    } catch (e) {
      toast.error(errorMessage(e))
      setDeleting(false)
    }
  }

  const unread = notes.data?.unread ?? 0

  return (
    <Page>
      <PageHeader icon={<Settings />} hue="slate" title="الإعدادات" description="بيانات حسابك، الإشعارات، وتحكمك في بياناتك." />

      <div className="grid gap-6 md:grid-cols-[200px_minmax(0,1fr)] lg:gap-10">
        {/* Sub-nav: vertical on ≥md, scrollable row on mobile */}
        <nav aria-label="أقسام الإعدادات" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:overflow-visible md:px-0">
          <ul className="flex gap-1 md:sticky md:top-8 md:flex-col">
            {SECTIONS.map((s) => {
              const on = s.key === section
              return (
                <li key={s.key} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => pick(s.key)}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "flex h-9 w-full items-center gap-2 whitespace-nowrap rounded-md px-2 text-start text-[0.8125rem] transition-colors",
                      focusRing,
                      on
                        ? "bg-card font-medium text-foreground shadow-[0_0_0_1px_rgba(255,255,255,0.07),0_1px_2px_rgba(0,0,0,0.35)]"
                        : "text-muted-foreground hover:bg-white/[0.05] hover:text-foreground",
                    )}
                  >
                    <HueDot hue={s.hue} icon={s.icon} size="sm" />
                    <span className="flex-1">{s.label}</span>
                    {s.key === "notifications" && unread > 0 ? (
                      <span className="rounded-full bg-cta px-1.5 text-[0.6875rem] font-medium leading-[1.125rem] text-white tabular-nums">{formatNumber(unread)}</span>
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="min-w-0 space-y-6">
          {section === "profile" ? (
            <Panel id="profile" title="الملف الشخصي" description="الاسم والإيميل المرتبطين بحسابك." padded={false} className="card-sheen">
              {me.error ? (
                <div className="p-4">
                  <ErrorState message={errorMessage(me.error)} onRetry={() => me.mutate()} />
                </div>
              ) : !me.data ? (
                <div className="p-4">
                  <SkeletonBlock className="h-16" />
                </div>
              ) : (
                <>
                  <div className="relative isolate flex items-center gap-3 overflow-hidden border-b border-border px-4 py-5">
                    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
                      <div className="glow-violet absolute inset-0" />
                      <div className="bg-dots mask-radial absolute inset-0 opacity-60" />
                    </div>
                    <span
                      aria-hidden
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cta/20 text-base font-semibold text-link-ink shadow-[0_0_0_4px_var(--card),0_0_0_5px_rgba(255,255,255,0.1)]"
                    >
                      {(me.data.user.name || me.data.user.email).trim().charAt(0).toUpperCase() || "؟"}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{me.data.user.name ?? "حسابك"}</p>
                      <p className="truncate text-xs text-muted-foreground">بيانات حسابك الأساسية</p>
                    </div>
                  </div>
                  <Row label="الاسم">
                    <p className="text-[0.8125rem] font-medium text-foreground">{me.data.user.name ?? "—"}</p>
                  </Row>
                  <Row label="الإيميل" hint="بتدخل بيه وبتوصلك عليه التحديثات.">
                    <p dir="ltr" className="text-start text-[0.8125rem] font-medium text-foreground">
                      {me.data.user.email}
                    </p>
                  </Row>
                </>
              )}
            </Panel>
          ) : null}

          {section === "notifications" ? (
            <Panel
              id="notifications"
              className="card-sheen"
              title="الإشعارات"
              description="تحديثات عمليات البحث والدفع."
              padded={false}
              actions={
                unread > 0 ? (
                  <Button variant="outline" size="sm" disabled={marking} onClick={() => markRead()}>
                    علّم الكل كمقروء
                  </Button>
                ) : null
              }
            >
              {notes.error ? (
                <div className="p-4">
                  <ErrorState message={errorMessage(notes.error)} onRetry={() => notes.mutate()} />
                </div>
              ) : !notes.data ? (
                <div className="p-4">
                  <LoadingRows rows={3} />
                </div>
              ) : notes.data.items.length === 0 ? (
                <EmptyState title="مفيش إشعارات" description="تحديثات البحث والدفع هتظهر هنا أول بأول." icon={<Bell className="text-amber-300" />} />
              ) : (
                <ul className="divide-y divide-border">
                  {notes.data.items.map((n) => {
                    const href = safeLink(n.link)
                    return (
                      <li key={n.id} className={cn("flex flex-wrap items-start justify-between gap-2 px-4 py-3", !n.readAt && "bg-cta/[0.06]")}>
                        <div className="min-w-0 flex-1">
                          <p className="text-[0.8125rem] font-medium text-foreground">
                            {!n.readAt ? <span className="me-1.5 inline-block h-1.5 w-1.5 rounded-full bg-focus align-middle" aria-label="جديد" /> : null}
                            {n.title}
                          </p>
                          <p className="mt-0.5 whitespace-pre-line text-[0.8125rem] leading-6 text-muted-foreground">{n.body}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {formatDate(n.createdAt)}
                            {href ? (
                              <>
                                {" · "}
                                <Link href={href} className="font-medium text-foreground hover:underline">
                                  افتح
                                </Link>
                              </>
                            ) : null}
                          </p>
                        </div>
                        {!n.readAt ? (
                          <Button variant="ghost" size="sm" disabled={marking} onClick={() => markRead([n.id])}>
                            علّم كمقروء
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
              <Panel id="privacy" title="الخصوصية والبيانات" description="إزاي بنتعامل مع بياناتك، وتقدر تنزّل نسخة منها." padded={false} className="card-sheen">
                <Row label="بنحتفظ بإيه؟">
                  <ul className="list-disc space-y-1 ps-5 text-[0.8125rem] leading-6 text-foreground marker:text-muted-foreground">
                    <li>بنحتفظ ببيانات حسابك وعمليات البحث والقوائم وسجل الكريدت والدفع عشان نقدملك الخدمة.</li>
                    <li>صور إثبات التحويل بيشوفها فريق المراجعة بس، ومش بتظهر لأي حد تاني.</li>
                    <li>استخدم النتائج للتواصل المهني بس — مفيش سبام ولا رسايل جماعية مزعجة.</li>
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

              <section aria-labelledby="danger-title" className="rounded-xl border border-rose-500/30 bg-card">
                <div className="border-b border-rose-500/30 px-4 py-2.5">
                  <h2 id="danger-title" className="text-sm font-semibold text-rose-300">
                    مسح الحساب
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">منطقة خطر — الخطوة دي مينفعش ترجع فيها.</p>
                </div>
                <Row label="اكتب إيميلك للتأكيد" htmlFor="confirm-email">
                  <p className="text-[0.8125rem] leading-6 text-foreground">
                    مسح الحساب نهائي. بياناتك الشخصية وقوائمك وإشعاراتك هتتمسح، والكريدت المتبقي والوصول للكورس هيضيعوا. سجلات الدفع والكريدت بتفضل محفوظة من غير بياناتك الشخصية لأغراض المحاسبة.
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
