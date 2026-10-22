"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { Briefcase, Pencil, Plus, Sparkles, Trash2 } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatDate } from "@/lib/client/format"
import { EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, StatusPill } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { ConfirmDialog, errorMessage, type BusinessProfile } from "@/components/dashboard-app/shared"
import { ProfileWizard } from "@/components/dashboard-app/profile-wizard"
import { CATEGORIES } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"

const catAr = (k: string) => CATEGORIES.find((c) => c.key === k)?.ar ?? k
const govAr = (k: string) => GOVERNORATES.find((g) => g.key === k)?.ar ?? k

/** Business profiles: what the customer sells. Reused by every AI campaign. */
export default function ProfilePage() {
  const { data, error, isLoading, mutate } = useSWR<{ items: BusinessProfile[] }>("/api/profiles", fetcher)
  const [editing, setEditing] = useState<BusinessProfile | "new" | null>(null)
  const [archive, setArchive] = useState<BusinessProfile | null>(null)
  const [busy, setBusy] = useState(false)
  const params = useSearchParams()
  const router = useRouter()

  // /dashboard/profile?new=1 (old /dashboard/onboarding links) opens the new-profile form.
  useEffect(() => {
    if (params.get("new") === "1") {
      setEditing("new")
      router.replace("/dashboard/profile", { scroll: false })
    }
  }, [params, router])

  async function doArchive() {
    if (!archive) return
    setBusy(true)
    try {
      await api(`/api/profiles/${archive.id}`, { method: "DELETE" })
      toast.success("الملف اتشال")
      setArchive(null)
      await mutate()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (editing) {
    const p = editing === "new" ? null : editing
    return (
      <Page className="max-w-3xl">
        <PageHeader title={p ? `تعديل ${p.businessName}` : "ملف شركة جديد"} icon={<Briefcase />} hue="magenta" />
        <ProfileWizard
          key={p?.id ?? "new"}
          initial={p}
          profileId={p?.id}
          onSaved={() => {
            setEditing(null)
            void mutate()
          }}
        />
        <Button variant="ghost" onClick={() => setEditing(null)}>
          رجوع للملفات
        </Button>
      </Page>
    )
  }

  return (
    <Page>
      <PageHeader
        title="ملف شركتي"
        icon={<Briefcase />}
        hue="magenta"
        description="بنستخدم البيانات دي عشان نجهز فكرة بيع ورسالة تواصل مناسبة لكل شركة في حملاتك. تقدر تعمل أكتر من ملف لو بتبيع خدمات مختلفة."
        actions={
          <Button variant="outline" onClick={() => setEditing("new")}>
            <Plus aria-hidden /> ملف جديد
          </Button>
        }
      />
      {error ? (
        <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
      ) : isLoading || !data ? (
        <LoadingRows rows={3} />
      ) : data.items.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<Briefcase />}
            title="لسه معملتش ملف لشركتك"
            description="قولنا بتبيع إيه ومين عميلك — دقيقتين بس."
            action={
              <Button asChild>
                <Link href="/start">ابدأ</Link>
              </Button>
            }
          />
        </Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.items.map((p) => (
            <Panel
              key={p.id}
              title={
                <span className="flex items-center gap-2">
                  {p.businessName}
                  {p.isDefault ? <StatusPill label="الأساسي" tone="info" /> : null}
                </span>
              }
              actions={
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setEditing(p)}>
                    <Pencil aria-hidden /> تعديل
                  </Button>
                  <Button size="sm" variant="ghost" aria-label={`شيل ${p.businessName}`} onClick={() => setArchive(p)}>
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              }
            >
              <dl className="space-y-2.5 text-[0.8125rem]">
                <div>
                  <dt className="text-xs text-muted-foreground">بتبيع</dt>
                  <dd className="font-medium text-foreground">{p.mainOffer}</dd>
                </div>
                {p.idealCustomers ? (
                  <div>
                    <dt className="text-xs text-muted-foreground">عميلك</dt>
                    <dd>{p.idealCustomers}</dd>
                  </div>
                ) : null}
                {p.targetCategories.length || p.targetGovernorates.length ? (
                  <div>
                    <dt className="text-xs text-muted-foreground">الاستهداف</dt>
                    <dd>{[...p.targetCategories.map(catAr), ...p.targetGovernorates.map(govAr)].join(" · ")}</dd>
                  </div>
                ) : null}
                <p className="text-xs text-muted-foreground">آخر تعديل {formatDate(p.updatedAt)}</p>
              </dl>
              <Button asChild size="sm" className="mt-4">
                <Link href={`/dashboard/campaigns/new?profile=${p.id}`}>
                  <Sparkles aria-hidden /> حملة جديدة بالملف ده
                </Link>
              </Button>
            </Panel>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={!!archive}
        onOpenChange={(o) => !o && setArchive(null)}
        title="تشيل الملف ده؟"
        description="الحملات القديمة وتحليلاتها هتفضل موجودة. مش هتقدر تعمل حملات جديدة بالملف ده."
        confirmLabel="أيوه، شيله"
        destructive
        busy={busy}
        onConfirm={doArchive}
      />
    </Page>
  )
}
