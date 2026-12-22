"use client"

import { useState, type ReactNode } from "react"
import useSWR from "swr"
import { Callout, Panel } from "@/components/kit"
import { Copy, Check, ChevronRight, ChevronLeft } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { ApiError, fetcher } from "@/lib/client/api"
import { ERRORS, errorText } from "@/content/copy"
import { formatNumber } from "@/lib/client/format"
import { CATEGORIES } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"

/* ---------- Types shared across dashboard pages ---------- */

export interface MeResponse {
  user: { id: string; email: string; name: string | null; role: string }
  wallet: {
    availableCredits: number
    reservedCredits: number
    trialPreviewsUsed: number
    trialRemaining: number
    aiAvailable?: number
    aiReserved?: number
    researchAvailable?: number
    researchReserved?: number
  }
  unreadNotifications: number
}

export interface JobFilters {
  intent?: "INDIVIDUAL" | "BUSINESS"
  categoryKey?: string | null
  keywords?: string | null
  governorateKey?: string
  cityKey?: string | null
  districtKey?: string | null
  requirePhone?: boolean
  requireWebsite?: boolean
}

export interface JobListItem {
  id: string
  intent: "INDIVIDUAL" | "BUSINESS"
  mode: "PAID" | "PREVIEW"
  filters: JobFilters
  requestedCount: number
  fulfilledCount: number
  estimatedCost: number
  actualCharged: number
  releasedCredits: number
  status: string
  progress: number
  isDemo: boolean
  errorCode: string | null
  createdAt: string
  finishedAt: string | null
  campaignName?: string | null
  productMode?: string | null
}

export interface Paged<T> {
  total: number
  page: number
  pageSize: number
  items: T[]
}

export type FieldState = "AVAILABLE" | "MISSING" | "HIDDEN"

export interface ResultRow {
  resultId: string
  businessUid: string
  name: string
  category: string | null
  area: string
  address: string | null
  phones: string[]
  website: string | null
  emails: string[]
  socialLinks: string[]
  fields: { phone: FieldState; website: FieldState; email: FieldState; address: FieldState }
  visibility: "PREVIEW" | "UNLOCKED"
  source: string
  fromCache: boolean
  isDemo: boolean
  lastCheckedAt: string
  freshness: "RECENTLY_CHECKED" | "OLDER" | "EXPIRED"
  coverageScore: number
  status: string
  deliveredAt: string
  prospectStatus: ProspectStatus
  insight: InsightView | null
  /** Lead validation (missing on old API responses). */
  quality?: ResultQuality
  jobId: string
}

/** Three separate lead-validation scores (mirrors server ResultQuality). */
export interface ResultQuality {
  tier: "PRIMARY" | "LOWER_CONFIDENCE" | null
  matchScore: number | null
  matchReasons: string[]
  activity: string | null
  activityReasons: string[]
  contactabilityScore: number | null
  contactReasons: string[]
  operatingStatus: string
  latestReviewAt: string | null
  phoneLineTypes: string[]
  provider?: { operatingStatus: string; operatingStatusAt: string | null; rating: number | null; reviewCount: number | null }
  checks?: {
    review: { status: string; checkedAt: string | null } | null
    website: { status: string; detail: string | null; checkedAt: string | null } | null
    phone: { checkedAt: string | null; numbers: number; formatValid: number; connectivityVerified: number } | null
  }
  lastFetchedAt?: string
}

export type ProspectStatus = "NEW" | "SAVED" | "CONTACTED" | "INTERESTED" | "NOT_INTERESTED"

export const PROSPECT_STATUS: Record<ProspectStatus, { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger" | "brand" }> = {
  NEW: { label: "جديد", tone: "neutral" },
  SAVED: { label: "محفوظ", tone: "info" },
  CONTACTED: { label: "اتواصلت", tone: "brand" },
  INTERESTED: { label: "مهتم", tone: "success" },
  NOT_INTERESTED: { label: "مش مهتم", tone: "danger" },
}

/** AI opportunity analysis + outreach suggestion for one lead (mirrors server InsightView). */
export interface InsightView {
  id: string
  opportunityAngle: string
  relevanceReason: string
  suggestedService: string
  conversationAngle: string
  whatsappMessage: string
  whatsappSuggested: string
  emailSubject: string | null
  emailOpening: string | null
  emailSuggested: string | null
  evidence: { claim: string; sourceUrl: string | null; evidenceType: "OBSERVED" | "INDUSTRY_INFERENCE" }[]
  limitations: string[]
  insufficientEvidence: boolean
  isMock: boolean
  generatedAt: string
}

export interface BusinessProfile {
  id: string
  businessName: string
  industry: string | null
  website: string | null
  description: string | null
  services: string[]
  mainOffer: string
  idealCustomers: string | null
  targetCategories: string[]
  targetGovernorates: string[]
  targetCities: string[]
  notes: string | null
  isDefault: boolean
  updatedAt: string
}

export interface SavedList {
  id: string
  name: string
  description: string | null
  itemCount: number
  createdAt: string
  updatedAt: string
}

export interface ExportItem {
  id: string
  format: "CSV" | "XLSX"
  status: string
  rowCount: number
  excludedCount: number
  searchJobId: string | null
  listId: string | null
  expiresAt: string
  createdAt: string
  expired: boolean
}

/* ---------- Hooks / helpers ---------- */

export function useMe() {
  return useSWR<MeResponse>("/api/me", fetcher)
}

/**
 * Money/plan errors use the copy deck (say what happened and what to do next);
 * everything else keeps the server's specific message.
 */
const DECK_CODES = new Set(["INSUFFICIENT_CREDITS", "TRIAL_EXHAUSTED", "CHECKOUT_DISABLED", "ORDER_EXPIRED", "EXPORT_NOT_ALLOWED", "INTERNAL"])

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return DECK_CODES.has(e.code) ? errorText(e.code, e.message) : e.message
  return ERRORS.INTERNAL
}

export const INTENT_LABEL: Record<string, string> = {
  INDIVIDUAL: "فرص (أفراد)",
  BUSINESS: "عملاء (أنشطة)",
}

/** Every search opens its table (progress, details and rows live there). */
export function jobHref(j: { id: string }): string {
  return `/dashboard/results/${j.id}`
}

/** Human Arabic description of a job's filters (category/keywords + area). */

export function describeFilters(f: JobFilters | null | undefined): { what: string; where: string } {
  if (!f) return { what: "—", where: "—" }
  const cat = f.categoryKey ? CATEGORIES.find((c) => c.key === f.categoryKey)?.ar : null
  const what = [cat, f.keywords ? `«${f.keywords}»` : null].filter(Boolean).join(" · ") || "—"
  const gov = GOVERNORATES.find((g) => g.key === f.governorateKey)
  const city = gov?.cities.find((c) => c.key === f.cityKey)
  const district = city?.districts?.find((d) => d.key === f.districtKey)
  const where = [district?.ar, city && city.ar !== gov?.ar ? city.ar : null, gov?.ar].filter(Boolean).join("، ") || "—"
  return { what, where }
}

/* ---------- Small UI pieces ---------- */

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setDone(true)
      toast.success("اتنسخ")
      setTimeout(() => setDone(false), 2000)
    } catch {
      toast.error("مقدرناش ننسخ — انسخه يدويًا")
    }
  }
  return (
    <Button type="button" variant="outline" size="sm" onClick={copy} aria-label={label}>
      {done ? <Check aria-hidden /> : <Copy aria-hidden />}
      {done ? "اتنسخ" : "نسخ"}
    </Button>
  )
}

export function Pagination({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages <= 1) return null
  return (
    <nav aria-label="التنقل بين الصفحات" className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3">
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronRight aria-hidden /> السابق
      </Button>
      <span className="num text-meta text-muted-foreground" aria-live="polite">
        صفحة {formatNumber(page)} من {formatNumber(pages)}
      </span>
      <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        التالي <ChevronLeft aria-hidden />
      </Button>
    </nav>
  )
}

/** Controlled confirmation dialog. `onConfirm` may be async; dialog closes when it resolves. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive,
  busy,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  title: string
  description: ReactNode
  confirmLabel: string
  destructive?: boolean
  busy?: boolean
  onConfirm: () => void | Promise<void>
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="text-sm leading-6 text-muted-foreground">{description}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel disabled={busy}>رجوع</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            className={destructive ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined}
            onClick={async (e) => {
              e.preventDefault()
              await onConfirm()
            }}
          >
            {busy ? "لحظة..." : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Must appear on any screen showing demo data (same copy as ui-states DemoBanner, without the outer margin). */
export function DemoNotice() {
  return (
    <Callout tone="demo" title="وضع تجريبي">
      دي بيانات وهمية للتجربة بس — مش عملاء حقيقيين، والأرقام مش للاتصال، ومش بتخصم من رصيدك المدفوع.
    </Callout>
  )
}

/** [label, value, optional hint] row for RailList. */
export type RailItem = [ReactNode, ReactNode, ReactNode?]

/** Vertical key/value rows for a detail page's narrow right-rail panel. */
export function RailList({ items }: { items: RailItem[] }) {
  return (
    <dl className="divide-y divide-border text-sm">
      {items.map(([k, v, hint], i) => (
        <div key={i} className="py-2.5 first:pt-0 last:pb-0">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="shrink-0 text-muted-foreground">{k}</dt>
            <dd className="min-w-0 break-words num text-end font-semibold text-foreground">{v}</dd>
          </div>
          {hint ? <p className="mt-0.5 text-meta text-muted-foreground">{hint}</p> : null}
        </div>
      ))}
    </dl>
  )
}

export function SectionCard({ title, children, actions, className }: { title?: ReactNode; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <Panel title={title} actions={actions} className={className}>
      {children}
    </Panel>
  )
}
