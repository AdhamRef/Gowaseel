"use client"

import { useState } from "react"
import { Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { api } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { cn } from "@/lib/utils"
import { errorMessage } from "./shared"

interface ExportCreated {
  export: { id: string; rowCount: number; excludedCount: number; expiresAt: string }
}

/** What an export includes — show it next to the export buttons. */
export const EXPORT_NOTE = "الملف بيشمل بس العملاء المفتوحين (مش المعاينة) واللي مصدرهم بيسمح بالتنزيل."

/**
 * Creates an export at `endpoint` (job or list export route) and starts the download.
 * Pass `showNote={false}` when the caller already shows EXPORT_NOTE (e.g. as a panel description).
 */
export function ExportButtons({ endpoint, disabled, showNote = true, className }: { endpoint: string; disabled?: boolean; showNote?: boolean; className?: string }) {
  const [busy, setBusy] = useState<"CSV" | "XLSX" | null>(null)
  const [last, setLast] = useState<ExportCreated["export"] | null>(null)
  const [err, setErr] = useState<string | null>(null)

  async function run(format: "CSV" | "XLSX") {
    if (busy) return
    setBusy(format)
    setErr(null)
    try {
      const res = await api<ExportCreated>(endpoint, { body: { format } })
      setLast(res.export)
      if (res.export.rowCount === 0) {
        toast.message("مفيش عملاء مسموح بتنزيلهم في الملف ده")
        return
      }
      const dl = await api<{ url: string }>(`/api/exports/${res.export.id}`)
      window.location.href = dl.url
      toast.success("التحميل بدأ")
    } catch (e) {
      setErr(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" disabled={disabled || !!busy} onClick={() => run("CSV")}>
          <FileText aria-hidden /> {busy === "CSV" ? "بنجهز..." : "نزّل CSV"}
        </Button>
        <Button variant="outline" size="sm" disabled={disabled || !!busy} onClick={() => run("XLSX")}>
          <FileSpreadsheet aria-hidden /> {busy === "XLSX" ? "بنجهز..." : "نزّل Excel"}
        </Button>
      </div>
      {showNote ? <p className="text-xs text-muted-foreground">{EXPORT_NOTE}</p> : null}
      {last ? (
        <p className="max-w-sm text-xs text-foreground" aria-live="polite">
          اتنزّل {formatNumber(last.rowCount)} عميل
          {last.excludedCount > 0 ? ` · اتستبعد ${formatNumber(last.excludedCount)} عميل لأن مصدره مايسمحش بالتنزيل` : ""} · الرابط صالح لحد{" "}
          {formatDate(last.expiresAt)}
        </p>
      ) : null}
      {err ? (
        <p role="alert" className="max-w-sm text-xs font-medium text-destructive">
          {err}
        </p>
      ) : null}
    </div>
  )
}


/** Create an export at `endpoint` and start the download; the outcome is reported in a toast. */
export function useExportRun(endpoint: string) {
  const [busy, setBusy] = useState(false)

  async function run(format: "CSV" | "XLSX") {
    if (busy) return
    setBusy(true)
    try {
      const res = await api<ExportCreated>(endpoint, { body: { format } })
      if (res.export.rowCount === 0) {
        toast.message("مفيش عملاء مسموح بتنزيلهم", { description: EXPORT_NOTE })
        return
      }
      const dl = await api<{ url: string }>(`/api/exports/${res.export.id}`)
      window.location.href = dl.url
      toast.success(`اتنزّل ${formatNumber(res.export.rowCount)} عميل`, {
        description:
          (res.export.excludedCount > 0 ? `اتستبعد ${formatNumber(res.export.excludedCount)} عميل مصدره مايسمحش بالتنزيل · ` : "") + `الرابط صالح لحد ${formatDate(res.export.expiresAt)}`,
      })
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return { busy, run }
}

/**
 * Compact «نزّل» dropdown (CSV / Excel) for page headers. Same flow as ExportButtons.
 */
export function ExportMenu({ endpoint, disabled, label = "نزّل الملف" }: { endpoint: string; disabled?: boolean; label?: string }) {
  const { busy, run } = useExportRun(endpoint)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={disabled || busy}>
        <Button variant="outline" size="sm">
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />} {label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuItem onSelect={() => void run("XLSX")}>
          <FileSpreadsheet /> ملف Excel
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void run("CSV")}>
          <FileText /> ملف CSV
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <p className="px-2 py-1.5 text-xs text-muted-foreground">{EXPORT_NOTE}</p>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** One-tap Excel download (mobile action bar). */
export function ExportExcelButton({ endpoint, disabled, size = "xl", className }: { endpoint: string; disabled?: boolean; size?: "default" | "lg" | "xl"; className?: string }) {
  const { busy, run } = useExportRun(endpoint)
  return (
    <Button size={size} variant="outline" className={className} disabled={disabled || busy} onClick={() => void run("XLSX")}>
      {busy ? <Loader2 className="animate-spin" aria-hidden /> : <FileSpreadsheet aria-hidden />} نزّل Excel
    </Button>
  )
}
