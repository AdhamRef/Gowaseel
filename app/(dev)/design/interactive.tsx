"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Filter, Landmark, Menu, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogIcon, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from "@/components/ui/responsive-dialog"
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { SegmentedTabs } from "@/components/kit/tabs"
import { BarChart } from "@/components/kit/chart"
import { ActionBar } from "@/components/kit/action-bar"

export function OverlayDemos() {
  return (
    <div className="flex flex-wrap gap-3">
      <ResponsiveDialog>
        <ResponsiveDialogTrigger asChild>
          <Button>نافذة متجاوبة</Button>
        </ResponsiveDialogTrigger>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>احفظ خطتك</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>على الموبايل دي بتفتح من تحت، وعلى الكمبيوتر في النص.</ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogBody>
            <p className="text-sm text-muted-foreground">مطاعم · الجيزة · 800 عميل.</p>
          </ResponsiveDialogBody>
          <ResponsiveDialogFooter>
            <Button size="lg">احفظ خطتي</Button>
            <Button size="lg" variant="outline">
              بعدين
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline">نافذة (Dialog)</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogIcon>
              <Landmark />
            </DialogIcon>
            <DialogTitle>حوّل 799 جنيه</DialogTitle>
            <DialogDescription>من محفظة فودافون كاش على الرقم اللي تحت، وبعدها ارفع صورة التحويل.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button size="lg">ارفع صورة التحويل</Button>
            <Button size="lg" variant="outline">
              رجوع
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Drawer>
        <DrawerTrigger asChild>
          <Button variant="outline">درج (Drawer)</Button>
        </DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>قرار التحويل</DrawerTitle>
            <DrawerDescription>المبلغ المتوقع 799 ج.م</DrawerDescription>
          </DrawerHeader>
          <DrawerFooter>
            <Button size="xl" variant="success">
              المبلغ مطابق — وافق
            </Button>
            <Button size="lg" variant="outline">
              ارفض
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline">
            <Menu /> قائمة (Sheet)
          </Button>
        </SheetTrigger>
        <SheetContent side="right">
          <SheetHeader>
            <SheetTitle>القائمة</SheetTitle>
          </SheetHeader>
          <nav className="flex flex-col gap-1 p-3">
            {["الرئيسية", "حملاتي", "العملاء", "الرصيد"].map((x, i) => (
              <a key={x} href="#" className={i === 0 ? "flex h-12 items-center rounded-lg bg-accent px-3 text-base font-semibold text-accent-foreground" : "flex h-12 items-center rounded-lg px-3 text-base text-muted-foreground hover:bg-accent hover:text-accent-foreground"}>
                {x}
              </a>
            ))}
          </nav>
          <SheetFooter>
            <Button size="lg" block>
              حملة جديدة
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Sheet>
        <SheetTrigger asChild>
          <Button variant="ghost">
            <Filter /> فلاتر (من الشمال)
          </Button>
        </SheetTrigger>
        <SheetContent side="left">
          <SheetHeader>
            <SheetTitle>فلاتر</SheetTitle>
          </SheetHeader>
          <p className="p-5 text-sm text-muted-foreground">الفلاتر والتفاصيل بتفتح من آخر السطر.</p>
        </SheetContent>
      </Sheet>

      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="destructive">
            <Trash2 /> امسح القائمة
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>تمسح القائمة؟</AlertDialogTitle>
            <AlertDialogDescription>العملاء اللي فيها هيفضلوا في حملتهم. الخطوة دي مالهاش رجوع.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90">امسح</AlertDialogAction>
            <AlertDialogCancel>لا</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export function ToastDemos() {
  return (
    <div className="flex flex-wrap gap-3">
      <Button variant="outline" onClick={() => toast.success("اتنسخ الرقم", { description: "010 1234 5678" })}>
        نجاح
      </Button>
      <Button variant="outline" onClick={() => toast.error("الصورة مش واضحة", { description: "صوّر إيصال التحويل تاني.", duration: 6000 })}>
        خطأ
      </Button>
      <Button variant="outline" onClick={() => toast("اتحفظت خطتك", { action: { label: "افتحها", onClick: () => undefined } })}>
        مع زرار
      </Button>
    </div>
  )
}

export function ControlDemos() {
  const [seg, setSeg] = useState<"new" | "contacted" | "interested">("new")
  const [loading, setLoading] = useState(false)
  return (
    <div className="space-y-6">
      <Tabs defaultValue="history">
        <TabsList>
          <TabsTrigger value="pay">ادفع</TabsTrigger>
          <TabsTrigger value="history">السجل</TabsTrigger>
        </TabsList>
        <TabsContent value="pay" className="text-sm text-muted-foreground">
          تبويب «ادفع».
        </TabsContent>
        <TabsContent value="history" className="text-sm text-muted-foreground">
          تبويب «السجل».
        </TabsContent>
      </Tabs>

      <Tabs defaultValue="all">
        <TabsList variant="underline">
          <TabsTrigger value="all">الكل</TabsTrigger>
          <TabsTrigger value="waiting">مستني مراجعة</TabsTrigger>
          <TabsTrigger value="done">اتراجع</TabsTrigger>
        </TabsList>
        <TabsContent value="all" className="sr-only">
          مثال
        </TabsContent>
        <TabsContent value="waiting" className="sr-only">
          مثال
        </TabsContent>
        <TabsContent value="done" className="sr-only">
          مثال
        </TabsContent>
      </Tabs>

      <SegmentedTabs
        label="حالة العميل"
        value={seg}
        onChange={setSeg}
        options={[
          { value: "new", label: "جديد", count: 24 },
          { value: "contacted", label: "اتواصلت", count: 6 },
          { value: "interested", label: "مهتم", count: 2 },
        ]}
      />

      <ToggleGroup type="multiple" variant="chip" defaultValue={["phone"]} aria-label="فلاتر">
        {[
          ["phone", "فيه تليفون"],
          ["whatsapp", "فيه واتساب"],
          ["site", "فيه موقع"],
          ["maps", "على الخريطة"],
          ["new", "اتضاف الأسبوع ده"],
        ].map(([v, l]) => (
          <ToggleGroupItem key={v} value={v}>
            {l}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label className="mb-1.5 block text-meta font-semibold">المحافظة</Label>
          <Select defaultValue="giza">
            <SelectTrigger className="w-full" size="lg" aria-label="المحافظة">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cairo">القاهرة</SelectItem>
              <SelectItem value="giza">الجيزة</SelectItem>
              <SelectItem value="alex">الإسكندرية</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col justify-end gap-3">
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <Checkbox defaultChecked /> موافق على الشروط
          </label>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <Switch defaultChecked /> تنبيهات واتساب
          </label>
        </div>
      </div>

      <RadioGroup defaultValue="b" className="flex flex-wrap gap-4">
        {[
          ["a", "400 عميل"],
          ["b", "800 عميل"],
          ["c", "1500 عميل"],
        ].map(([v, l]) => (
          <label key={v} className="flex min-h-11 items-center gap-2.5 text-sm">
            <RadioGroupItem value={v} /> {l}
          </label>
        ))}
      </RadioGroup>

      <Button
        size="lg"
        loading={loading}
        onClick={() => {
          setLoading(true)
          window.setTimeout(() => setLoading(false), 2000)
        }}
      >
        {loading ? "بنحفظ…" : "جرّب حالة التحميل"}
      </Button>
    </div>
  )
}

export function ChartDemo() {
  return (
    <BarChart
      caption="عملاء اتجمعوا في آخر 7 أيام"
      data={[
        { label: "سبت", value: 40 },
        { label: "حد", value: 64 },
        { label: "اتنين", value: 52 },
        { label: "تلات", value: 90 },
        { label: "أربع", value: 71 },
        { label: "خميس", value: 108 },
        { label: "جمعة", value: 33 },
      ]}
      height={140}
    />
  )
}

export function ActionBarDemo() {
  return (
    <ActionBar label="المبلغ" value="799 ج.م">
      <Button size="xl">ارفع صورة التحويل</Button>
    </ActionBar>
  )
}
