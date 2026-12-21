"use client"

import { useState } from "react"
import { ImageOff, ZoomIn } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { formatDate } from "@/lib/client/format"

/**
 * Authenticated payment screenshot viewer. The image streams from an
 * admin-only, audited endpoint — never a public URL. Click to enlarge.
 */
export function ScreenshotViewer({
  orderId,
  submissionId,
  version,
  deletedAt,
  width,
  height,
}: {
  orderId: string
  submissionId: string
  version: number
  deletedAt?: string | null
  width?: number | null
  height?: number | null
}) {
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const src = `/api/admin/payments/${orderId}/screenshot/${submissionId}`
  const alt = `صورة إثبات التحويل — نسخة رقم ${version}`

  if (deletedAt) {
    return (
      <div className="flex h-48 w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-input bg-muted/40 p-4 text-center text-[0.8125rem] text-muted-foreground">
        <ImageOff className="h-6 w-6 text-muted-foreground/70" aria-hidden />
        <p>الصورة اتمسحت حسب سياسة الاحتفاظ بالبيانات</p>
        <p className="text-xs">بتاريخ {formatDate(deletedAt)}</p>
      </div>
    )
  }

  if (failed) {
    return (
      <div role="alert" className="flex h-48 w-full flex-col items-center justify-center gap-2 rounded-md border border-rose-500/30 bg-rose-500/10 p-4 text-center text-[0.8125rem] text-rose-200">
        <ImageOff className="h-6 w-6" aria-hidden />
        <p>مقدرناش نحمّل الصورة. جرّب تحدّث الصفحة.</p>
        <button type="button" className="text-xs font-medium underline" onClick={() => setFailed(false)}>
          جرّب تاني
        </button>
      </div>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group relative block w-full overflow-hidden rounded-md border border-border bg-canvas transition-colors hover:border-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:ring-offset-1 focus-visible:ring-offset-background"
        aria-label={`${alt} — اضغط للتكبير`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- authenticated stream, not optimizable */}
        <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className="max-h-80 w-full object-contain" />
        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-background/80 px-2 py-0.5 text-xs text-foreground opacity-90 ring-1 ring-border backdrop-blur-sm group-hover:opacity-100">
          <ZoomIn className="h-3.5 w-3.5" aria-hidden /> تكبير
        </span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir="rtl" className="max-h-[95vh] w-[95vw] max-w-5xl overflow-auto sm:max-w-5xl">
          <DialogHeader className="text-right sm:text-right">
            <DialogTitle>{alt}</DialogTitle>
            <DialogDescription>
              {width && height ? `${width}×${height} بكسل. ` : ""}الصورة ممكن تكون متعدّلة — قارنها بسجل المحفظة الفعلي.
            </DialogDescription>
          </DialogHeader>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} className="mx-auto h-auto max-w-full rounded-md ring-1 ring-border" />
        </DialogContent>
      </Dialog>
    </>
  )
}
