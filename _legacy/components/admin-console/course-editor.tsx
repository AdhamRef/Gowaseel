"use client"

import { useEffect, useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { CircleDollarSign, EyeOff, GraduationCap, Pencil, Plus, Users } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatEgp, formatNumber } from "@/lib/client/format"
import { Markdown } from "@/components/app/markdown"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { EmptyState, ErrorState, KpiStrip, LoadingRows, Page, PageHeader, Panel } from "@/components/kit"
import { FormSection } from "@/components/admin-app/config-editor"
import { Field, NativeSelect, Note, Pill, errMsg } from "./shared"

interface Lesson {
  id: string
  moduleId: string
  slug: string
  title: string
  summary: string | null
  kind: "TEXT" | "VIDEO" | string
  body: string | null
  videoUrl: string | null
  templateUrl: string | null
  exercise: string | null
  checklist: string[]
  durationMin: number | null
  order: number
  published: boolean
  isFreePreview: boolean
}
interface CourseModule {
  id: string
  title: string
  description: string | null
  track: string
  order: number
  published: boolean
  lessons: Lesson[]
}
interface Course {
  id: string
  slug: string
  title: string
  subtitle: string | null
  description: string | null
  priceMinor: number
  currency: string
  includedCredits: number
  published: boolean
  checkoutEnabled: boolean
  instructorName: string | null
  instructorBio: string | null
  modules: CourseModule[]
}

const TRACKS: Record<string, string> = { COMMON: "مشترك", EMPLOYMENT: "مسار التوظيف", FREELANCE_BUSINESS: "مسار الفريلانس / البيزنس" }

const post = (body: unknown) => api<{ result: unknown }>("/api/admin/course", { method: "POST", body })

export function CourseEditor() {
  const { data, error, isLoading, mutate } = useSWR<{ course: Course | null; enrollments: number }>("/api/admin/course", fetcher, { revalidateOnFocus: false })
  const [moduleDlg, setModuleDlg] = useState<{ mod: CourseModule | null } | null>(null)
  const [lessonDlg, setLessonDlg] = useState<{ moduleId: string; lesson: Lesson | null; nextOrder: number } | null>(null)

  const header = <PageHeader title="الكورس" icon={<GraduationCap />} hue="emerald" description="تعديل بيانات الكورس والموديولات والدروس. الدروس غير المنشورة مش بتظهر للطلاب." />
  if (error || isLoading || !data || !data.course)
    return (
      <Page>
        {header}
        {error ? (
          <ErrorState message={errMsg(error)} onRetry={() => mutate()} />
        ) : isLoading || !data ? (
          <LoadingRows rows={6} />
        ) : (
          <Panel padded={false}>
            <EmptyState icon={<GraduationCap />} title="الكورس مش موجود" description="شغّل npm run db:seed عشان يتعمل الكورس الافتراضي." />
          </Panel>
        )}
      </Page>
    )
  const course = data.course
  const refresh = () => void mutate()
  const lessonCount = course.modules.reduce((n, m) => n + m.lessons.length, 0)

  return (
    <Page>
      {header}
      <KpiStrip
        className="card-sheen lg:grid-cols-3"
        items={[
          { label: "اشتراكات فعالة", value: formatNumber(data.enrollments), hue: "emerald", icon: <Users /> },
          { label: "السعر", value: formatEgp(course.priceMinor), hue: "coral", icon: <CircleDollarSign /> },
          { label: "الحالة", value: course.published ? "منشور" : "مش منشور", hue: course.published ? "blue" : "amber", icon: <GraduationCap />, hint: course.checkoutEnabled ? "الشراء مفتوح" : "الشراء مقفول" },
        ]}
      />

      <Panel
        title="الموديولات والدروس"
        description={`${formatNumber(course.modules.length)} موديول · ${formatNumber(lessonCount)} درس`}
        actions={
          <Button size="sm" onClick={() => setModuleDlg({ mod: null })}>
            <Plus aria-hidden /> موديول جديد
          </Button>
        }
        padded={false}
      >
        {course.modules.length === 0 ? (
          <EmptyState
            icon={<GraduationCap />}
            title="مفيش موديولات لسه"
            description="ابدأ بموديول، وبعدين ضيف دروسه."
            action={
              <Button onClick={() => setModuleDlg({ mod: null })}>
                <Plus aria-hidden /> موديول جديد
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-border">
            {course.modules.map((m) => (
              <section key={m.id} aria-label={m.title} className={m.published ? undefined : "bg-[#fefaf0]/60"}>
                <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="flex flex-wrap items-center gap-2 text-[0.8125rem] font-semibold text-foreground">
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e3f6ec] px-1 text-[0.6875rem] font-semibold tabular-nums text-[#12804f]">{m.order}</span> {m.title}
                      <Pill>{TRACKS[m.track] ?? m.track}</Pill>
                      {!m.published ? (
                        <Pill tone="warning">
                          <EyeOff className="h-3 w-3" aria-hidden /> مش منشور
                        </Pill>
                      ) : null}
                    </h3>
                    {m.description ? <p className="mt-0.5 text-xs text-muted-foreground">{m.description}</p> : null}
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => setModuleDlg({ mod: m })}>
                      <Pencil aria-hidden /> تعديل
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setLessonDlg({ moduleId: m.id, lesson: null, nextOrder: (m.lessons.at(-1)?.order ?? 0) + 1 })}>
                      <Plus aria-hidden /> درس
                    </Button>
                  </div>
                </div>
                {m.lessons.length ? (
                  <ul className="border-t border-border">
                    {m.lessons.map((l) => (
                      <li key={l.id} className={`flex flex-col gap-2 border-b border-border py-1.5 pe-4 ps-10 last:border-b-0 hover:bg-[#fafaf9] sm:flex-row sm:items-center sm:justify-between ${l.published ? "" : "opacity-80"}`}>
                        <div className="min-w-0 text-[0.8125rem]">
                          <span className="font-medium text-foreground">
                            <span className="tabular-nums text-muted-foreground">{l.order}.</span> {l.title}
                          </span>{" "}
                          <span dir="ltr" className="font-mono text-[0.6875rem] text-muted-foreground">
                            {l.slug}
                          </span>
                          <span className="mr-2 inline-flex flex-wrap gap-1 align-middle">
                            <Pill>{l.kind === "VIDEO" ? "فيديو" : "نص"}</Pill>
                            {l.durationMin ? <Pill>{l.durationMin} دقيقة</Pill> : null}
                            {l.isFreePreview ? <Pill tone="info">معاينة مجانية</Pill> : null}
                            {!l.published ? <Pill tone="warning">مش منشور</Pill> : null}
                          </span>
                        </div>
                        <Button size="sm" variant="ghost" className="self-start sm:self-auto" onClick={() => setLessonDlg({ moduleId: m.id, lesson: l, nextOrder: l.order })}>
                          <Pencil aria-hidden /> تعديل
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="border-t border-border py-2.5 pe-4 ps-10 text-xs text-muted-foreground">مفيش دروس في الموديول ده.</p>
                )}
              </section>
            ))}
          </div>
        )}
      </Panel>

      <CourseSettings course={course} onSaved={refresh} />

      {moduleDlg ? <ModuleDialog mod={moduleDlg.mod} nextOrder={(course.modules.at(-1)?.order ?? 0) + 1} onClose={() => setModuleDlg(null)} onSaved={refresh} /> : null}
      {lessonDlg ? <LessonDialog modules={course.modules} {...lessonDlg} onClose={() => setLessonDlg(null)} onSaved={refresh} /> : null}
    </Page>
  )
}

function CourseSettings({ course, onSaved }: { course: Course; onSaved: () => void }) {
  const init = () => ({
    title: course.title,
    subtitle: course.subtitle ?? "",
    description: course.description ?? "",
    priceEgp: String(course.priceMinor / 100),
    includedCredits: String(course.includedCredits),
    published: course.published,
    checkoutEnabled: course.checkoutEnabled,
    instructorName: course.instructorName ?? "",
    instructorBio: course.instructorBio ?? "",
  })
  const [f, setF] = useState(init)
  const [saving, setSaving] = useState(false)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setF(init()), [course])

  const save = async () => {
    const price = Number(f.priceEgp)
    const credits = Number(f.includedCredits)
    if (f.title.trim().length < 3) return toast.error("العنوان قصير")
    if (!(price >= 1)) return toast.error("السعر لازم يكون 1 ج.م على الأقل")
    if (!Number.isInteger(credits) || credits < 0) return toast.error("الكريدت لازم رقم صحيح")
    setSaving(true)
    try {
      await post({
        action: "UPDATE_COURSE",
        data: {
          title: f.title.trim(),
          subtitle: f.subtitle.trim() || null,
          description: f.description.trim() || null,
          priceMinor: Math.round(price * 100),
          includedCredits: credits,
          published: f.published,
          checkoutEnabled: f.checkoutEnabled,
          instructorName: f.instructorName.trim() || null,
          instructorBio: f.instructorBio.trim() || null,
        },
      })
      toast.success("بيانات الكورس اتحفظت")
      onSaved()
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel title="إعدادات الكورس" padded={false}>
      <div className="divide-y divide-border">
        <FormSection title="المحتوى" description="العنوان والوصف اللي بيظهروا في صفحة الكورس.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="c-title" label="العنوان">
              <Input id="c-title" maxLength={140} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
            </Field>
            <Field id="c-sub" label="العنوان الفرعي">
              <Input id="c-sub" maxLength={300} value={f.subtitle} onChange={(e) => setF({ ...f, subtitle: e.target.value })} />
            </Field>
          </div>
          <Field id="c-desc" label="الوصف">
            <Textarea id="c-desc" rows={4} maxLength={5000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
        </FormSection>

        <FormSection title="السعر والنشر" description="السعر والكريدت المجاني وحالة النشر والشراء.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="c-price" label="السعر (ج.م)" hint="بيتخزن بالقرش">
              <Input id="c-price" type="number" min={1} step="0.01" className="tabular-nums" value={f.priceEgp} onChange={(e) => setF({ ...f, priceEgp: e.target.value })} />
            </Field>
            <Field id="c-credits" label="كريدت مجاني مع الكورس">
              <Input id="c-credits" type="number" min={0} max={10000} className="tabular-nums" value={f.includedCredits} onChange={(e) => setF({ ...f, includedCredits: e.target.value })} />
            </Field>
            <div className="flex h-9 items-center justify-between rounded-md border border-border px-3">
              <Label htmlFor="c-pub" className="text-[0.8125rem]">
                منشور
              </Label>
              <Switch id="c-pub" checked={f.published} onCheckedChange={(v) => setF({ ...f, published: v })} />
            </div>
            <div className="flex h-9 items-center justify-between rounded-md border border-border px-3">
              <Label htmlFor="c-co" className="text-[0.8125rem]">
                الشراء مفتوح
              </Label>
              <Switch id="c-co" checked={f.checkoutEnabled} onCheckedChange={(v) => setF({ ...f, checkoutEnabled: v })} />
            </div>
          </div>
        </FormSection>

        <FormSection title="المدرب" description="بيظهر في صفحة الكورس.">
          <Note tone="warning">اكتب معلومات حقيقية بس عن المدرب — من غير ادعاءات أو أرقام نتائج مش متأكد منها.</Note>
          <Field id="c-iname" label="اسم المدرب">
            <Input id="c-iname" maxLength={120} value={f.instructorName} onChange={(e) => setF({ ...f, instructorName: e.target.value })} />
          </Field>
          <Field id="c-ibio" label="نبذة عن المدرب">
            <Textarea id="c-ibio" rows={3} maxLength={3000} value={f.instructorBio} onChange={(e) => setF({ ...f, instructorBio: e.target.value })} />
          </Field>
        </FormSection>
      </div>
      <div className="border-t border-border bg-[#fafaf9] px-4 py-3">
        <Button onClick={save} disabled={saving}>
          {saving ? "بيتحفظ…" : "احفظ إعدادات الكورس"}
        </Button>
      </div>
    </Panel>
  )
}

function ModuleDialog({ mod, nextOrder, onClose, onSaved }: { mod: CourseModule | null; nextOrder: number; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ title: mod?.title ?? "", description: mod?.description ?? "", track: mod?.track ?? "COMMON", order: String(mod?.order ?? nextOrder), published: mod?.published ?? false })
  const [saving, setSaving] = useState(false)
  const save = async () => {
    const order = Number(f.order)
    if (f.title.trim().length < 2) return toast.error("العنوان قصير")
    if (!Number.isInteger(order) || order < 1 || order > 100) return toast.error("الترتيب من 1 لـ 100")
    const data = { title: f.title.trim(), description: f.description.trim() || null, track: f.track, order, published: f.published }
    setSaving(true)
    try {
      await post(mod ? { action: "UPDATE_MODULE", id: mod.id, data } : { action: "CREATE_MODULE", data })
      toast.success("الموديول اتحفظ")
      onSaved()
      onClose()
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setSaving(false)
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="sm:max-w-lg">
        <DialogHeader className="text-right sm:text-right">
          <DialogTitle>{mod ? "تعديل موديول" : "موديول جديد"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <Field id="m-title" label="العنوان">
            <Input id="m-title" maxLength={140} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          </Field>
          <Field id="m-desc" label="الوصف">
            <Textarea id="m-desc" rows={2} maxLength={1000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="m-track" label="المسار">
              <NativeSelect id="m-track" value={f.track} onChange={(v) => setF({ ...f, track: v })}>
                {Object.entries(TRACKS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field id="m-order" label="الترتيب">
              <Input id="m-order" type="number" min={1} max={100} value={f.order} onChange={(e) => setF({ ...f, order: e.target.value })} />
            </Field>
          </div>
          <div className="flex h-9 items-center justify-between rounded-md border border-border px-3">
            <Label htmlFor="m-pub">منشور</Label>
            <Switch id="m-pub" checked={f.published} onCheckedChange={(v) => setF({ ...f, published: v })} />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>
            إلغاء
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "بيتحفظ…" : "احفظ"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function LessonDialog({ modules, moduleId, lesson, nextOrder, onClose, onSaved }: { modules: CourseModule[]; moduleId: string; lesson: Lesson | null; nextOrder: number; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    moduleId: lesson?.moduleId ?? moduleId,
    slug: lesson?.slug ?? "",
    title: lesson?.title ?? "",
    summary: lesson?.summary ?? "",
    kind: lesson?.kind === "VIDEO" ? "VIDEO" : "TEXT",
    body: lesson?.body ?? "",
    videoUrl: lesson?.videoUrl ?? "",
    templateUrl: lesson?.templateUrl ?? "",
    exercise: lesson?.exercise ?? "",
    checklist: (lesson?.checklist ?? []).join("\n"),
    durationMin: lesson?.durationMin ? String(lesson.durationMin) : "",
    order: String(lesson?.order ?? nextOrder),
    published: lesson?.published ?? false,
    isFreePreview: lesson?.isFreePreview ?? false,
  })
  const [saving, setSaving] = useState(false)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))

  const httpsOk = (u: string) => !u.trim() || /^https:\/\/[^\s]+$/i.test(u.trim())

  const save = async () => {
    const order = Number(f.order)
    const duration = f.durationMin.trim() ? Number(f.durationMin) : null
    const checklist = f.checklist.split("\n").map((s) => s.trim()).filter(Boolean)
    if (!/^[a-z0-9-]{2,60}$/.test(f.slug)) return toast.error("الـ slug لازم حروف إنجليزي صغيرة وأرقام وشرطة (2-60)")
    if (f.title.trim().length < 2) return toast.error("العنوان قصير")
    if (!httpsOk(f.videoUrl) || !httpsOk(f.templateUrl)) return toast.error("الروابط لازم تبدأ بـ https://")
    if (f.kind === "VIDEO" && !f.videoUrl.trim()) return toast.error("درس الفيديو محتاج رابط فيديو")
    if (!Number.isInteger(order) || order < 1 || order > 100) return toast.error("الترتيب من 1 لـ 100")
    if (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 600)) return toast.error("المدة من 1 لـ 600 دقيقة")
    if (checklist.length > 30 || checklist.some((c) => c.length > 200)) return toast.error("الـ checklist: حد أقصى 30 بند وكل بند 200 حرف")
    const data = {
      moduleId: f.moduleId,
      slug: f.slug,
      title: f.title.trim(),
      summary: f.summary.trim() || null,
      kind: f.kind,
      body: f.body || null,
      videoUrl: f.videoUrl.trim() || null,
      templateUrl: f.templateUrl.trim() || null,
      exercise: f.exercise.trim() || null,
      checklist,
      durationMin: duration,
      order,
      published: f.published,
      isFreePreview: f.isFreePreview,
    }
    setSaving(true)
    try {
      await post(lesson ? { action: "UPDATE_LESSON", id: lesson.id, data } : { action: "CREATE_LESSON", data })
      toast.success("الدرس اتحفظ")
      onSaved()
      onClose()
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader className="text-right sm:text-right">
          <DialogTitle>{lesson ? "تعديل درس" : "درس جديد"}</DialogTitle>
          <DialogDescription>الدرس مش هيظهر للطلاب غير لما يبقى منشور (والموديول منشور).</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="l-mod" label="الموديول">
            <NativeSelect id="l-mod" value={f.moduleId} onChange={(v) => set("moduleId", v)}>
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.order}. {m.title}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="l-slug" label="Slug (للرابط)" hint="مثال: cv-basics">
            <Input id="l-slug" dir="ltr" className="font-mono text-xs" maxLength={60} value={f.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} />
          </Field>
          <Field id="l-title" label="العنوان">
            <Input id="l-title" maxLength={160} value={f.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <Field id="l-kind" label="النوع">
            <NativeSelect id="l-kind" value={f.kind} onChange={(v) => set("kind", v)}>
              <option value="TEXT">نص</option>
              <option value="VIDEO">فيديو</option>
            </NativeSelect>
          </Field>
          <div className="sm:col-span-2">
            <Field id="l-sum" label="ملخص">
              <Textarea id="l-sum" rows={2} maxLength={500} value={f.summary} onChange={(e) => set("summary", e.target.value)} />
            </Field>
          </div>
          <div className="sm:col-span-2 grid gap-3 lg:grid-cols-2">
            <Field id="l-body" label="المحتوى (Markdown)" hint="مدعوم: ## و ### عناوين، - و 1. قوائم، **عريض**، `كود`.">
              <Textarea id="l-body" rows={14} maxLength={100000} value={f.body} onChange={(e) => set("body", e.target.value)} className="font-mono text-xs" />
            </Field>
            <div>
              <p className="mb-1.5 text-[0.8125rem] font-medium text-foreground">معاينة</p>
              <div className="h-[calc(100%-1.75rem)] min-h-40 overflow-y-auto rounded-md border border-border bg-[#fafaf9] p-3" aria-live="polite">
                {f.body.trim() ? <Markdown source={f.body} /> : <p className="text-[0.8125rem] text-[#9b9b96]">المعاينة هتظهر هنا.</p>}
              </div>
            </div>
          </div>
          <Field id="l-video" label="رابط الفيديو (https بس)" hint="ارفع الفيديو على منصة عندك حقوق استضافتها.">
            <Input id="l-video" dir="ltr" type="url" value={f.videoUrl} onChange={(e) => set("videoUrl", e.target.value)} aria-invalid={!httpsOk(f.videoUrl)} />
          </Field>
          <Field id="l-tpl" label="رابط القالب (https بس)">
            <Input id="l-tpl" dir="ltr" type="url" value={f.templateUrl} onChange={(e) => set("templateUrl", e.target.value)} aria-invalid={!httpsOk(f.templateUrl)} />
          </Field>
          <div className="sm:col-span-2">
            <Field id="l-ex" label="التمرين">
              <Textarea id="l-ex" rows={3} maxLength={5000} value={f.exercise} onChange={(e) => set("exercise", e.target.value)} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field id="l-check" label="Checklist" hint="بند في كل سطر (حد أقصى 30).">
              <Textarea id="l-check" rows={4} value={f.checklist} onChange={(e) => set("checklist", e.target.value)} />
            </Field>
          </div>
          <Field id="l-dur" label="المدة (دقيقة)">
            <Input id="l-dur" type="number" min={1} max={600} value={f.durationMin} onChange={(e) => set("durationMin", e.target.value)} />
          </Field>
          <Field id="l-order" label="الترتيب">
            <Input id="l-order" type="number" min={1} max={100} value={f.order} onChange={(e) => set("order", e.target.value)} />
          </Field>
          <div className="flex h-9 items-center justify-between rounded-md border border-border px-3">
            <Label htmlFor="l-pub">منشور</Label>
            <Switch id="l-pub" checked={f.published} onCheckedChange={(v) => set("published", v)} />
          </div>
          <div className="flex h-9 items-center justify-between rounded-md border border-border px-3">
            <Label htmlFor="l-free">معاينة مجانية</Label>
            <Switch id="l-free" checked={f.isFreePreview} onCheckedChange={(v) => set("isFreePreview", v)} />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>
            إلغاء
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "بيتحفظ…" : "احفظ الدرس"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
