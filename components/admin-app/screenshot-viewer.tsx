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
  const alt = `صورة التحويل رقم ${version}`

  if (deletedAt) {
    return (
      <div className="flex h-48 w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-input bg-muted/40 p-4 text-center text-sm text-muted-foreground">
        <ImageOff className="h-6 w-6 text-muted-foreground/70" aria-hidden />
        <p>الصورة اتمسحت حسب سياسة الاحتفاظ بالبيانات</p>
        <p className="text-xs">بتاريخ {formatDate(deletedAt)}</p>
      </div>
    )
  }

  if (failed) {
    return (
      <div role="alert" className="flex h-48 w-full flex-col items-center justify-center gap-2 rounded-md border border-destructive/25 bg-destructive-soft p-4 text-center text-sm text-destructive-ink">
        <ImageOff className="h-6 w-6" aria-hidden />
        <p>مقدرناش نحمّل الصورة. جرّب تحدّث الصفحة.</p>
        <button type="button" className="min-h-11 text-sm font-semibold underline underline-offset-4" onClick={() => setFailed(false)}>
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
        className="group relative block w-full overflow-hidden rounded-lg border border-border bg-canvas transition-colors hover:border-input focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        aria-label={`كبّر ${alt}`}
      >
        {/* The recorded size holds the space, so the page does not jump while the proof loads. */}
        <img src={src} alt={alt} width={width ?? undefined} height={height ?? undefined} onError={() => setFailed(true)} className="h-auto max-h-[26rem] min-h-48 w-full object-contain lg:max-h-[34rem]" />
        <span className="absolute bottom-3 end-3 inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-sm">
          <ZoomIn className="h-3.5 w-3.5" aria-hidden /> تكبير
        </span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[95vh] w-[95vw] max-w-5xl overflow-auto sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>{alt}</DialogTitle>
            <DialogDescription>
              {width && height ? `${width}×${height} بكسل. ` : ""}الصورة ممكن تكون متعدّلة، فقارنها بسجل المحفظة نفسه.
            </DialogDescription>
          </DialogHeader>
          <img src={src} alt={alt} className="mx-auto h-auto max-w-full rounded-md ring-1 ring-border" />
        </DialogContent>
      </Dialog>
    </>
  )
}
