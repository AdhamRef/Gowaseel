import type { Metadata } from "next"
import { notFound } from "next/navigation"
import type { ReactNode } from "react"
import { AlertCircle, ArrowLeft, Copy, Inbox, Users, Wallet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Skeleton } from "@/components/ui/skeleton"
import { FIELD_ERROR, FIELD_HELP, FIELD_LABEL, FIELD_OPEN, FIELD_OPTIONAL, fieldClass } from "@/components/ui/field"
import { Callout, DataTable, EmptyState, ErrorState, KpiCard, KpiStrip, LoadingRows, Panel, StatusPill } from "@/components/kit"
import { Tracker } from "@/components/kit/tracker"
import { StatementCard, StatementGhostLine, StatementLine } from "@/components/kit/statement"
import { Receipt, ReceiptRow, ReceiptTotal } from "@/components/kit/receipt"
import { JobStatusBadge, LiveDot, OrderStatusBadge } from "@/components/kit/status-badge"
import { Guilloche } from "@/components/brand/guilloche"
import { PayMarks } from "@/components/brand/pay-marks"
import { Logo } from "@/components/brand/logo"
import { maskRef } from "@/lib/mask"
import { cn } from "@/lib/utils"
import { ActionBarDemo, ChartDemo, ControlDemos, OverlayDemos, ToastDemos } from "./interactive"

/**
 * Dev-only kit preview (design-system-b §7 WP1). Every component and state of
 * Direction B on one page, at 375 and 1440. Not rendered in production.
 */
export const metadata: Metadata = { title: "نظام التصميم", robots: { index: false, follow: false } }

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-6 border-b py-10 last:border-0 sm:py-14">
      <h2 id={`${id}-t`} className="font-display text-h2 font-semibold">
        {title}
      </h2>
      {note ? <p className="mt-1 max-w-[40rem] text-sm text-muted-foreground">{note}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  )
}

const SWATCHES: Array<[string, string, string]> = [
  ["background", "bg-background", "#FFFFFF"],
  ["canvas", "bg-canvas", "#F4F7FB"],
  ["foreground / ink", "bg-foreground", "#0A1B3D"],
  ["muted-foreground", "bg-muted-foreground", "#51607A"],
  ["subtle-foreground", "bg-subtle-foreground", "#64728A"],
  ["primary", "bg-primary", "#1748C4"],
  ["primary-hover", "bg-primary-hover", "#123A9E"],
  ["secondary", "bg-secondary", "#EEF2F8"],
  ["accent", "bg-accent", "#EAF0FD"],
  ["teal (decor)", "bg-teal", "#00A3A3"],
  ["success", "bg-success", "#0E7A50"],
  ["warning", "bg-warning", "#B45309"],
  ["destructive", "bg-destructive", "#C8322B"],
  ["border", "bg-border", "#DDE4EF"],
  ["border-strong", "bg-border-strong", "#C5CFDF"],
  ["input", "bg-input", "#8291AA"],
]

const LEADS = [
  { name: "مطعم أبو شقرة", area: "مطاعم · الدقي", phone: "01012345482", status: "جديد" },
  { name: "عيادة د. محمد للأسنان", area: "عيادات أسنان · المهندسين", phone: "01198765421", status: "اتواصلت" },
  { name: "صيدلية الشفاء", area: "صيدليات · فيصل", phone: "01234567890", status: "مهتم" },
]

export default function DesignPage() {
  if (process.env.NODE_ENV === "production") notFound()

  return (
    <div className="min-h-dvh bg-canvas pb-32">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Logo size="sm" subtitle="نظام التصميم" inline />
          <Badge tone="live">
            <LiveDot /> Direction B · light
          </Badge>
        </div>
      </header>

      <main className="container-page">
        <section className="relative isolate overflow-hidden py-12 sm:py-16">
          <Guilloche className="absolute -end-24 -top-24 -z-10 size-[28rem] text-primary/[0.07]" />
          <p className="text-meta font-semibold text-primary">كشف حساب عملاءك</p>
          <h1 className="mt-2 font-display text-display font-bold">بنكي، هادي، ودقيق</h1>
          <p className="mt-3 max-w-[34rem] text-lead text-muted-foreground">ورق أبيض على خلفية رمادي مزرق، حبر كحلي، ولون فعل واحد. الأرقام كلها على نفس الخط: <span className="num font-semibold text-foreground">799 ج.م</span>.</p>
        </section>

        <Section id="color" title="الألوان" note="لون فعل واحد (primary). التيل للإشارة بس، عمره ما يبقى نص.">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {SWATCHES.map(([name, cls, hex]) => (
              <div key={name} className="overflow-hidden rounded-lg border bg-card">
                <div className={cn("h-14 border-b", cls)} />
                <div className="p-2.5">
                  <p className="truncate text-xs font-semibold">{name}</p>
                  <p dir="ltr" className="num text-end text-xs text-muted-foreground">
                    {hex}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section id="type" title="الخطوط" note="Noto Kufi Arabic للعناوين، Noto Sans Arabic للنص، Inter للأرقام (.num). مفيش letter-spacing على العربي، وأصغر مقاس 14px.">
          <div className="space-y-4">
            <p className="font-display text-display font-bold">عملاءك جاهزين</p>
            <p className="font-display text-h1 font-bold">عنوان قسم (h1)</p>
            <p className="font-display text-h2 font-semibold">عنوان صفحة في التطبيق (h2)</p>
            <p className="text-h3 font-semibold">عنوان كارت (h3)</p>
            <p className="max-w-[40rem] text-lead text-muted-foreground">مقدمة القسم (lead): بتقولنا بتبيع إيه ولمين، وإحنا بنجمعلك العملاء.</p>
            <p className="max-w-[40rem] text-body">النص العادي 16px وارتفاع السطر 1.75 علشان العربي يتقري براحة على الموبايل.</p>
            <p className="text-meta text-muted-foreground">بيانات ثانوية وتواريخ (meta 14px)</p>
            <div className="flex flex-wrap items-end gap-8">
              <p className="num text-price font-bold">799 ج.م</p>
              <p className="num text-kpi font-semibold">1,240</p>
              <bdi dir="ltr" className="num text-lg font-semibold">
                010 1234 5678
              </bdi>
            </div>
          </div>
        </Section>

        <Section id="buttons" title="الأزرار" note="sm 40 · default 44 · lg 48 · xl 56 · icon 44. زرار أساسي واحد في الشاشة.">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <Button>أساسي</Button>
              <Button variant="secondary">ثانوي</Button>
              <Button variant="outline">إطار</Button>
              <Button variant="ghost">شفاف</Button>
              <Button variant="destructive">ارفض</Button>
              <Button variant="success">وافق</Button>
              <Button variant="link">رابط</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm">صغير</Button>
              <Button>عادي</Button>
              <Button size="lg">كبير</Button>
              <Button size="xl">
                ابدأ حملتك <ArrowLeft />
              </Button>
              <Button size="icon" variant="outline" aria-label="انسخ">
                <Copy />
              </Button>
              <Button size="icon-sm" variant="ghost" aria-label="انسخ">
                <Copy />
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button disabled>معطّل</Button>
              <Button variant="outline" disabled>
                معطّل
              </Button>
              <Button loading>
                <ArrowLeft /> بنحفظ…
              </Button>
              <Button size="lg" variant="outline" loading>
                بنرفع…
              </Button>
            </div>
            <div className="max-w-[24rem]">
              <Button size="lg" block>
                احفظ خطتي واعمل حسابي
              </Button>
            </div>
            <div className="surface-ink relative isolate overflow-hidden rounded-2xl p-6">
              <Guilloche className="absolute -start-20 -top-24 -z-10 size-[22rem] text-white/[0.08]" />
              <p className="text-sm text-muted-foreground">على الكحلي (surface-ink) الزرار الأساسي بيتظبط لوحده:</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Button size="lg">ابدأ دلوقتي</Button>
                <Button size="lg" variant="link" className="text-white">
                  شوف الأسعار
                </Button>
              </div>
            </div>
          </div>
        </Section>

        <Section id="fields" title="الحقول" note="الحدود بلون input (3.19:1). على الموبايل النص 16px دايمًا.">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="f1" className={FIELD_LABEL}>
                اسمك
              </label>
              <Input id="f1" fieldSize="lg" placeholder="مثلًا: أحمد" />
              <p className={FIELD_HELP}>هنستخدمه في الإيصال بس.</p>
            </div>
            <div>
              <label htmlFor="f2" className={FIELD_LABEL}>
                رقم الواتساب <span className={FIELD_OPTIONAL}>(اختياري)</span>
              </label>
              <div dir="ltr" className="flex">
                <span className="num inline-flex h-12 items-center rounded-s-lg border border-e-0 border-input bg-muted px-3 text-sm text-muted-foreground">+20</span>
                <Input id="f2" fieldSize="lg" inputMode="tel" className="num rounded-s-none text-start" placeholder="10 1234 5678" />
              </div>
            </div>
            <div>
              <label htmlFor="f3" className={FIELD_LABEL}>
                الإيميل
              </label>
              <Input id="f3" fieldSize="lg" aria-invalid defaultValue="ahmed@" dir="ltr" className="text-start" />
              <p role="alert" className={FIELD_ERROR}>
                <AlertCircle className="mt-1 size-4 shrink-0" aria-hidden /> اكتب الإيميل كامل، زي name@gmail.com
              </p>
            </div>
            <div>
              <label htmlFor="f4" className={FIELD_LABEL}>
                مقفول
              </label>
              <Input id="f4" fieldSize="lg" disabled defaultValue="مش متاح دلوقتي" />
            </div>
            <div>
              <span className={FIELD_LABEL}>حالة الفتح (picker)</span>
              <div className={cn(fieldClass("lg"), FIELD_OPEN, "flex items-center")}>مطاعم</div>
            </div>
            <div>
              <span className={FIELD_LABEL}>شريط الهيرو (xl 56)</span>
              <Input fieldSize="xl" placeholder="نوع النشاط" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="f5" className={FIELD_LABEL}>
                ملاحظة
              </label>
              <Textarea id="f5" fieldSize="lg" placeholder="أي حاجة عايزنا نعرفها" />
            </div>
          </div>
        </Section>

        <Section id="controls" title="التبويبات والاختيارات">
          <ControlDemos />
        </Section>

        <Section id="badges" title="الشارات والحالات" note="28px: مش أهداف لمس. الحالات من مكان واحد: components/kit/status.ts.">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone="neutral">عادي</Badge>
              <Badge tone="info">معلومة</Badge>
              <Badge tone="success" dot>
                اتقبل
              </Badge>
              <Badge tone="warning" dot>
                بنراجع
              </Badge>
              <Badge tone="danger" dot>
                مرفوض
              </Badge>
              <Badge tone="live">
                <LiveDot /> شغالة
              </Badge>
              <Badge tone="solid">الأنسب</Badge>
              <Badge tone="outline">إطار</Badge>
              <Badge tone="locked">هيتفتح بعد الدفع</Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              <OrderStatusBadge status="AWAITING_TRANSFER" />
              <OrderStatusBadge status="PENDING_REVIEW" />
              <OrderStatusBadge status="NEEDS_INFO" />
              <OrderStatusBadge status="APPROVED" />
              <OrderStatusBadge status="REJECTED" />
              <JobStatusBadge status="QUEUED" />
              <JobStatusBadge status="RUNNING" />
              <JobStatusBadge status="COMPLETED" />
              <JobStatusBadge status="FAILED" />
              <StatusPill tone="brand" label="StatusPill (kit)" dot />
            </div>
          </div>
        </Section>

        <Section id="cards" title="الكروت">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(["default", "flat", "muted", "interactive", "raised"] as const).map((v) => (
              <Card key={v} variant={v} tabIndex={v === "interactive" ? 0 : undefined}>
                <CardHeader>
                  <CardTitle>كارت {v}</CardTitle>
                  <CardDescription>وصف قصير للكارت.</CardDescription>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">المحتوى هنا.</CardContent>
              </Card>
            ))}
            <Card variant="ink" className="px-6">
              <Guilloche className="absolute -end-16 -top-20 size-[18rem] text-white/[0.08]" />
              <div className="relative">
                <p className="text-meta text-muted-foreground">رصيد عملاء</p>
                <p className="num mt-1 text-kpi font-semibold">1,240</p>
                <p dir="ltr" className="num mt-1 text-end text-xs text-muted-foreground">
                  {maskRef(48213921)}
                </p>
                <div className="mt-4 flex gap-2">
                  <Button size="sm">زوّد رصيدك</Button>
                  <Button size="sm" variant="secondary">
                    حملة جديدة
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        </Section>

        <Section id="statement" title="الكشف والإيصال" note="كل عميل سطر بمصدر وتاريخ، زي معاملة في كشف حساب. الأرقام المتغطية LTR ومتغطية من السيرفر.">
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <StatementCard
              title="كشف عملاء · مطاعم · الجيزة"
              meta="مثال توضيحي — مش بيانات حقيقية"
              reference={maskRef(4821)}
              footer={
                <>
                  <span className="text-muted-foreground">
                    اتجمع <span className="num font-semibold text-foreground">24</span> عميل
                  </span>
                  <span className="text-muted-foreground">
                    المكرر: <span className="num font-semibold text-foreground">0 ج</span>
                  </span>
                </>
              }
            >
              <StatementLine name="مطعم أبو شقرة" sub="مطاعم · الدقي" source="مصدر عام" date="18 ديسمبر" channels={["phone", "whatsapp", "maps"]} animateIndex={0} />
              <StatementLine name="عيادة د. محمد للأسنان" sub="عيادات أسنان · المهندسين" source="مصدر عام" date="17 ديسمبر" phone="01012345482" masked locked animateIndex={1} />
              <StatementLine name="صيدلية الشفاء الكبرى" sub="صيدليات · فيصل" source="دليل الأعمال" date="15 ديسمبر" phone="01198765421" masked locked animateIndex={2} />
              <StatementGhostLine label="المدينة" />
            </StatementCard>
            <div className="grid gap-6">
              <Receipt title="إيصال · الباقة الأساسية" tag="الأنسب لأول حملة" featured footer={<Button size="lg" block>احفظ خطتي</Button>}>
                <ReceiptRow label="عدد العملاء" value="800" />
                <ReceiptRow label="سعر العميل" value="1.00 ج" />
                <ReceiptRow label="الصلاحية" value="مفتوحة" />
                <ReceiptRow label="الاشتراك" value="لا يوجد" muted />
                <ReceiptTotal label="الإجمالي" value="799 ج.م" note="مرة واحدة · مفيش اشتراك" />
              </Receipt>
              <Receipt title="إيصال · باقة البداية">
                <ReceiptRow label="عدد العملاء" value="400" />
                <ReceiptRow label="سعر العميل" value="1.00 ج" />
                <ReceiptTotal label="الإجمالي" value="399 ج.م" />
              </Receipt>
              <div className="flex flex-wrap items-center gap-3">
                <PayMarks />
                <span className="text-meta text-muted-foreground">إيصال لكل عملية</span>
              </div>
            </div>
          </div>
        </Section>

        <Section id="tracker" title="متتبع التحويل" note="رأسي تحت 1024px، أفقي فوقها. نفس المكوّن لكل عملية.">
          <div className="space-y-10">
            <Tracker
              steps={[
                { label: "اختار النوع والمنطقة", state: "done", meta: "مطاعم · الجيزة" },
                { label: "ادفع مرة واحدة", state: "current", meta: "فودافون كاش" },
                { label: "العملاء يوصلوا", state: "todo", meta: "بعد المراجعة" },
              ]}
            />
            <Tracker
              orientation="vertical"
              label="حالة الدفع"
              steps={[
                { label: "حوّل", state: "done" },
                { label: "ارفع الإيصال", state: "done" },
                { label: "بنراجع ونشغّل", state: "current", meta: <span className="inline-flex items-center gap-2"><LiveDot /> بنراجع تحويلك دلوقتي</span> },
              ]}
            />
          </div>
        </Section>

        <Section id="kpi" title="مؤشرات (KPI)">
          <div className="space-y-4">
            <KpiStrip
              items={[
                { label: "رصيد عملاء", value: "1,240", hue: "blue", icon: <Wallet /> },
                { label: "عملاء اتجمعوا", value: "3,480", hue: "emerald", icon: <Users />, trend: { value: "+12%", direction: "up" }, hint: "عن الأسبوع اللي فات" },
                { label: "اتواصلت معاهم", value: "86", hue: "amber", trend: { value: "−3%", direction: "down" } },
                { label: "حملات شغالة", value: "2", hue: "teal", href: "#kpi" },
              ]}
            />
            <div className="max-w-[20rem]">
              <KpiCard label="معاينات مجانية" value="20" hue="slate" />
            </div>
            <Panel title="عملاء الأسبوع" description="الوقت بيمشي من الشمال لليمين، زي الإكسل.">
              <ChartDemo />
            </Panel>
          </div>
        </Section>

        <Section id="table" title="قائمة العملاء + كروت الموبايل" note="من 768px وفوق عرض كامل بالأعمدة؛ تحتها كروت.">
          <Panel title="عملاء الحملة">
            <DataTable
              caption="عملاء الحملة"
              head={["الاسم", "النوع · المنطقة", "التليفون", "الحالة"]}
              rows={LEADS}
              renderCard={(l) => (
                <Card variant="interactive" className="gap-2 px-4 py-4 sm:py-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-h3 font-semibold">{l.name}</p>
                    <StatusPill tone={l.status === "مهتم" ? "success" : l.status === "اتواصلت" ? "warning" : "info"} label={l.status} />
                  </div>
                  <p className="text-meta text-muted-foreground">{l.area}</p>
                  <bdi dir="ltr" className="num text-end text-sm">
                    {l.phone}
                  </bdi>
                </Card>
              )}
            >
              {LEADS.map((l) => (
                <tr key={l.name}>
                  <td className="font-semibold text-foreground">{l.name}</td>
                  <td className="text-muted-foreground">{l.area}</td>
                  <td>
                    <bdi dir="ltr" className="num">
                      {l.phone}
                    </bdi>
                  </td>
                  <td>
                    <StatusPill tone={l.status === "مهتم" ? "success" : l.status === "اتواصلت" ? "warning" : "info"} label={l.status} />
                  </td>
                </tr>
              ))}
            </DataTable>
          </Panel>
        </Section>

        <Section id="overlays" title="النوافذ والقوائم" note="تحت 640px النافذة المتجاوبة بتفتح كدرج من تحت.">
          <OverlayDemos />
        </Section>

        <Section id="toasts" title="الإشعارات (toasts)">
          <ToastDemos />
        </Section>

        <Section id="states" title="الحالات">
          <div className="grid gap-6 lg:grid-cols-2">
            <EmptyState preview title="لسه مفيش عملاء هنا" description="أول ما حملتك تخلص، العملاء هيظهروا هنا كسطور بمصدر وتاريخ." action={<Button size="lg">ابدأ حملة</Button>} icon={<Inbox />} />
            <div className="space-y-4">
              <ErrorState message="مقدرناش نحمّل الحملات." supportHref="/contact" />
              <Callout tone="info" title="معلومة">
                الرصيد اللي ما يتصرفش بيفضل معاك.
              </Callout>
              <Callout tone="warning">رصيدك قرب يخلص: فاضل 80 عميل.</Callout>
              <Callout tone="success">اتقبل التحويل وحملتك اشتغلت.</Callout>
              <Callout tone="danger">الصورة مش واضحة.</Callout>
              <div className="space-y-2 rounded-xl border bg-card p-5">
                <Skeleton className="h-3.5 w-3/5" />
                <Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="h-3.5 w-2/5" delayed />
              </div>
              <LoadingRows rows={2} />
            </div>
          </div>
        </Section>

        <Section id="brand" title="عناصر الهوية" note="الجيوشيه ثابت (مفيش حركة)، وعمره ما يتعكس. علامات الدفع نصية لحد ما ييجي الشعار الرسمي.">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="relative grid h-56 place-items-center overflow-hidden rounded-xl border bg-card">
              <Guilloche className="size-64 text-primary/[0.25]" />
            </div>
            <div className="relative overflow-hidden rounded-xl border bg-card">
              <Guilloche variant="wave" className="h-24 w-full text-primary/[0.2]" />
            </div>
            <div className="surface-ink relative grid h-56 place-items-center overflow-hidden rounded-xl">
              <Guilloche className="size-64 text-white/[0.12]" />
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-6">
            <Logo size="md" href={null} />
            <PayMarks showLatin />
            <PayMarks size="sm" methods={["vodafone-cash", "instapay"]} />
          </div>
          <p className="mt-2 text-meta text-subtle-foreground">InstaPay مقفول (PAY_METHODS_CONFIG.instapay = false) لحد ما المالك يأكد.</p>
        </Section>

        <Section id="action-bar" title="شريط الفعل على الموبايل" note="ثابت تحت على الموبايل بس، ويختفي وقت الكيبورد أو شريط الكوكيز.">
          <p className="text-sm text-muted-foreground md:hidden">بص تحت الشاشة.</p>
          <p className="hidden text-sm text-muted-foreground md:block">بيظهر تحت 768px بس.</p>
          <ActionBarDemo />
        </Section>
      </main>
    </div>
  )
}
