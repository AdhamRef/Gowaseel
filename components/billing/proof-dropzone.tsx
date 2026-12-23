"use client"

import { useEffect, useState, type DragEvent, type FormEvent } from "react"
import { AlertCircle, ImageUp, RefreshCw } from "lucide-react"
import { api } from "@/lib/client/api"
import { errorMessage } from "@/components/dashboard-app/shared"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FIELD_HELP, FIELD_LABEL, FIELD_OPTIONAL } from "@/components/ui/field"
import { PAYMENT } from "@/content/copy"
import { cn } from "@/lib/utils"

export const PROOF_ACCEPT = "image/jpeg,image/png,image/webp"
export const PROOF_MAX_BYTES = 15_000_000
const D = PAYMENT.dropzone

/** Client-side check before upload (the server validates again). Null = OK. */
export function proofFileError(file: { type: string; size: number } | null): string | null {
  if (!file) return D.errors.missing
  if (!PROOF_ACCEPT.split(",").includes(file.type)) return D.errors.type
  if (file.size > PROOF_MAX_BYTES) return D.errors.size
  return null
}

/** Hosting and the server's default limit refuse bigger uploads, so larger photos are shrunk first. */
export const PROOF_UPLOAD_BYTES = 4_000_000

/** Shrinks a large photo in the browser (still readable at 2,400px). Returns the original when it's small enough or can't be read. */
export async function shrinkProof(file: File): Promise<File> {
  if (file.size <= PROOF_UPLOAD_BYTES) return file
  try {
    const img = await createImageBitmap(file)
    const scale = Math.min(1, 2400 / Math.max(img.width, img.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height)
    img.close()
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.88))
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file
  } catch {
    return file
  }
}

/**
 * The proof upload (design-system-b §7 WP4): a dashed dropzone (`border-2
 * border-dashed bg-canvas h-40`, drag state `border-primary bg-accent`) with a
 * preview, two optional fields, and the submit. Controlled `file` so the
 * page's mobile ActionBar can open the picker («ارفع صورة التحويل») and then
 * submit the same form («ابعت صورة التحويل»).
 */
export function ProofForm({
  orderId,
  file,
  onFile,
  onDone,
  onBusy,
  formId = "proof-form",
  inputId = "proof-file",
}: {
  orderId: string
  file: File | null
  onFile: (f: File | null) => void
  onDone: () => void
  /** Mirrors the upload state (the mobile ActionBar shows the same spinner). */
  onBusy?: (busy: boolean) => void
  formId?: string
  inputId?: string
}) {
  const [sender, setSender] = useState("")
  const [ref, setRef] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [drag, setDrag] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)

  useEffect(() => {
    if (!file) return setPreview(null)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  function pick(f: File | null) {
    setErr(f ? proofFileError(f) : null)
    onFile(f)
  }

  function onDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault()
    setDrag(false)
    pick(e.dataTransfer.files?.[0] ?? null)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const problem = proofFileError(file)
    setErr(problem)
    if (problem || !file) return
    setBusy(true)
    onBusy?.(true)
    const form = new FormData()
    form.append("file", await shrinkProof(file))
    if (sender.trim()) form.append("senderNumber", sender.trim())
    if (ref.trim()) form.append("customerReference", ref.trim())
    try {
      await api(`/api/payments/${orderId}/proof`, { form })
      onFile(null)
      setSender("")
      setRef("")
      onDone()
    } catch (e2) {
      setErr(errorMessage(e2))
    } finally {
      setBusy(false)
      onBusy?.(false)
    }
  }

  return (
    <section id="proof" aria-labelledby="proof-title" className="scroll-mt-24 rounded-2xl border bg-card p-5 shadow-card sm:p-6">
      <h2 id="proof-title" className="font-display text-h3 font-bold text-foreground">
        {PAYMENT.proofTitle}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{PAYMENT.proofHint}</p>
      <form id={formId} onSubmit={submit} className="mt-5 space-y-5" noValidate>
        <label
          htmlFor={inputId}
          onDragOver={(e) => {
            e.preventDefault()
            setDrag(true)
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
          className={cn(
            "relative flex min-h-40 cursor-pointer items-center justify-center gap-4 rounded-xl border-2 border-dashed p-4 text-center transition-colors duration-[var(--dur-1)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
            drag ? "border-primary bg-accent" : err ? "border-destructive bg-destructive-soft" : "border-border-strong bg-canvas hover:border-input",
            file && !drag && !err && "justify-start text-start",
          )}
        >
          {file && preview ? (
            <>
              <img src={preview} alt={D.chosen} className="h-32 w-24 shrink-0 rounded-md border bg-card object-cover" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-foreground" dir="auto">
                  {file.name}
                </span>
                <bdi dir="ltr" className="num mt-0.5 block text-end text-meta text-muted-foreground">
                  {file.size >= 1_000_000 ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(file.size / 1024))} KB`}
                </bdi>
                <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                  <RefreshCw className="size-4" aria-hidden /> {D.change}
                </span>
              </span>
            </>
          ) : (
            <span className="flex flex-col items-center gap-2">
              <span aria-hidden className="flex size-12 items-center justify-center rounded-xl bg-accent text-primary">
                <ImageUp className="size-6" strokeWidth={1.75} />
              </span>
              <span className="text-sm font-semibold text-foreground">{drag ? D.drag : D.idle}</span>
              <span className="text-meta text-muted-foreground">{D.types}</span>
            </span>
          )}
          <input id={inputId} type="file" accept={PROOF_ACCEPT} required className="sr-only" aria-invalid={!!err || undefined} aria-describedby={err ? "proof-error" : undefined} onChange={(e) => pick(e.target.files?.[0] ?? null)} />
        </label>

        {err ? (
          <p id="proof-error" role="alert" className="flex gap-1.5 text-meta text-destructive-ink">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {err}
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sender" className={FIELD_LABEL}>
              {D.sender} <span className={FIELD_OPTIONAL}>{D.optional}</span>
            </label>
            <Input fieldSize="lg" id="sender" dir="ltr" inputMode="tel" autoComplete="tel" maxLength={20} value={sender} onChange={(e) => setSender(e.target.value)} className="num text-start" />
          </div>
          <div>
            <label htmlFor="txref" className={FIELD_LABEL}>
              {D.txRef} <span className={FIELD_OPTIONAL}>{D.optional}</span>
            </label>
            <Input fieldSize="lg" id="txref" dir="ltr" maxLength={64} value={ref} onChange={(e) => setRef(e.target.value)} className="num text-start" />
          </div>
        </div>

        <div className="space-y-2">
          <Button type="submit" size="lg" loading={busy} className="w-full sm:w-auto">
            {busy ? PAYMENT.submitting : PAYMENT.submit}
          </Button>
          <p className={FIELD_HELP}>{PAYMENT.proofNote}</p>
        </div>
      </form>
    </section>
  )
}
