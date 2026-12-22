"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { ArrowLeft, Briefcase, Pencil, Plus, Trash2 } from "lucide-react"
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

/** What the customer sells. Optional: only campaigns with first messages use it. */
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
      toast.success("شلنا الملف.")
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
      <Page className="max-w-[48rem]">
        <PageHeader back={{ href: "/dashboard/profile", label: "ملف شركتي" }} title={p ? `تعديل ${p.businessName}` : "ملف جديد"} description="الاسم واللي بتبيعه بس هما الإجباريين. الباقي تقدر تكمّله بعدين." />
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
        description="بنكتب منه سبب الاختيار والرسالة الأولى لكل عميل في حملاتك اللي بالرسايل. لو بتبيع حاجات مختلفة، اعمل أكتر من ملف."
        actions={
          data?.items.length ? (
            <Button variant="outline" onClick={() => setEditing("new")}>
              <Plus aria-hidden /> ملف جديد
            </Button>
          ) : null
        }
      />
      {error ? (
        <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
      ) : isLoading || !data ? (
        <LoadingRows rows={3} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={<Briefcase />}
          title="لسه ما عملتش ملف لشغلك"
          description="مش لازم عشان تبدأ حملة. هتحتاجه بس لو عايز رسالة أولى جاهزة لكل عميل: اسم شغلك وبتبيع إيه، دقيقة واحدة."
          preview={
            <div className="space-y-2 rounded-lg border border-dashed border-border-strong bg-card p-4 text-start">
              <p className="text-sm font-semibold text-foreground">عين أمان</p>
              <p className="text-meta text-muted-foreground">بتبيع: تركيب كاميرات مراقبة للمحلات</p>
              <p className="text-meta text-muted-foreground">بتستهدف: محلات موبايلات · الجيزة</p>
            </div>
          }
          action={
            <Button size="lg" onClick={() => setEditing("new")}>
              <Plus aria-hidden /> اعمل ملف
            </Button>
          }
        />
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
                    <Pencil aria-hidden /> عدّل
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`شيل ${p.businessName}`} onClick={() => setArchive(p)}>
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              }
            >
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-meta text-muted-foreground">بتبيع</dt>
                  <dd className="font-semibold text-foreground">{p.mainOffer}</dd>
                </div>
                {p.idealCustomers ? (
                  <div>
                    <dt className="text-meta text-muted-foreground">عميلك</dt>
                    <dd className="text-foreground">{p.idealCustomers}</dd>
                  </div>
                ) : null}
                {p.targetCategories.length || p.targetGovernorates.length ? (
                  <div>
                    <dt className="text-meta text-muted-foreground">بتستهدف</dt>
                    <dd className="text-foreground">{[...p.targetCategories.map(catAr), ...p.targetGovernorates.map(govAr)].join(" · ")}</dd>
                  </div>
                ) : null}
                <p className="text-meta text-subtle-foreground">آخر تعديل {formatDate(p.updatedAt)}</p>
              </dl>
              <Button asChild variant="outline" className="mt-5">
                <Link href={`/dashboard/campaigns/new?profile=${p.id}`}>
                  حملة بالملف ده <ArrowLeft aria-hidden />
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
        description="حملاتك القديمة ورسايلها هتفضل موجودة. بس مش هتقدر تجهّز حملات جديدة بالملف ده."
        confirmLabel="أيوه، شيله"
        destructive
        busy={busy}
        onConfirm={doArchive}
      />
    </Page>
  )
}
