import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import {
  CHECKLIST,
  EMPTY_CHECKLIST,
  INFO_PRESETS,
  REJECT_PRESETS,
  WAIT_TONE,
  adminOrderStatus,
  afterDecisionHref,
  ageText,
  applyPreset,
  approveErrors,
  approvePayload,
  hasEnoughMonths,
  markAmountMatched,
  presetRange,
  splitEmails,
  supportErrors,
  type ApproveDraft,
  type Checklist,
} from "@/components/admin-app/queue-logic"
import { AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS, auditActionLabel, auditEntityLabel, auditHref, foldAudit } from "@/components/admin-app/audit-labels"
import { EVENT_LABELS, KPI_LABELS } from "@/components/admin-app/funnel-labels"
import { DataTable } from "@/components/admin-app/auto-table"
import { FUNNEL_EVENTS } from "@/server/analytics/events"
import { DEFAULT_SUPPORT_CONFIG, supportConfigSchema } from "@/server/config/defaults"

const ALL: Checklist = { checkedWalletHistory: true, amountMatches: true, destinationMatches: true, senderOrReferenceChecked: true, notPreviouslyUsed: true }
const draft = (p: Partial<ApproveDraft> = {}): ApproveDraft => ({ checklist: EMPTY_CHECKLIST, matched: false, typedMinor: null, externalReference: "", note: "", ...p })

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const f = join(dir, n)
    return statSync(f).isDirectory() ? files(f) : /\.tsx?$/.test(n) ? [f] : []
  })
}
const read = (dirs: string[]) => dirs.flatMap(files).map((f) => ({ f, src: readFileSync(f, "utf8") }))

describe("payment approval: speed never skips a safeguard", () => {
  it("«المبلغ مطابق» answers the amount only, never the other four checks", () => {
    const d = markAmountMatched(draft())
    expect(d.matched).toBe(true)
    expect(d.checklist).toEqual({ ...EMPTY_CHECKLIST, amountMatches: true })
    expect(approveErrors(d, 79900).checklist).toContain("4")
    expect(approveErrors(d, 79900).amount).toBeUndefined()
  })

  it("blocks approval while any single check is missing", () => {
    for (const { key } of CHECKLIST) expect(approveErrors(draft({ matched: true, checklist: { ...ALL, [key]: false } }), 100).checklist).toBeTruthy()
    expect(approveErrors(draft({ matched: true, checklist: ALL }), 100)).toEqual({})
  })

  it("blocks a missing or different amount", () => {
    expect(approveErrors(draft({ checklist: ALL }), 79900).amount).toBeTruthy()
    expect(approveErrors(draft({ checklist: ALL, typedMinor: 70000 }), 79900).amount).toContain("مش مطابق")
    expect(approveErrors(draft({ checklist: ALL, typedMinor: 79900 }), 79900)).toEqual({})
  })

  it("sends the checklist as ticked, and only one kind of amount", () => {
    const one = approvePayload(draft({ matched: true, checklist: { ...ALL, notPreviouslyUsed: false } }))
    expect(one).toMatchObject({ useExpectedAmount: true, checklist: { notPreviouslyUsed: false } })
    expect(one).not.toHaveProperty("verifiedAmountMinor")
    const typed = approvePayload(draft({ typedMinor: 79900, checklist: ALL, externalReference: " 123 ", note: " " }))
    expect(typed).toMatchObject({ verifiedAmountMinor: 79900, verifiedExternalReference: "123", note: undefined })
    expect(typed).not.toHaveProperty("useExpectedAmount")
  })

  it("goes to the next order, or back to the inbox when it is empty", () => {
    expect(afterDecisionHref("b", "a")).toBe("/admin/payments/b")
    expect(afterDecisionHref(null, "a")).toBe("/admin/payments")
    expect(afterDecisionHref("a", "a")).toBe("/admin/payments")
  })
})

describe("wait age and preset reasons", () => {
  it("reads naturally in Arabic", () => {
    expect([0, 1, 2, 7, 35, 60, 75, 120, 400, 1440, 2880, 4320].map(ageText)).toEqual(["لسه دلوقتي", "دقيقة", "دقيقتين", "7 دقايق", "35 دقيقة", "ساعة", "ساعة و 15 د", "ساعتين", "6 ساعات", "يوم", "يومين", "3 أيام"])
    expect(WAIT_TONE).toEqual({ ok: "neutral", warn: "warning", late: "danger" })
  })

  it("uses the approved copy, and swaps presets without losing typed words", () => {
    expect(INFO_PRESETS).toHaveLength(3)
    expect(REJECT_PRESETS.map((p) => p.text)).toContain("التحويل ده اتستخدم في طلب تاني قبل كده.")
    const [a, b] = INFO_PRESETS
    expect(applyPreset("", a.text)).toBe(a.text)
    expect(applyPreset(a.text, b.text)).toBe(b.text)
    expect(applyPreset("كلمني الأول", a.text)).toBe(`كلمني الأول\n${a.text}`)
    expect(applyPreset(`كلمني الأول\n${a.text}`, a.text)).toBe(`كلمني الأول\n${a.text}`)
  })

  it("never shows a raw order status", () => {
    expect(adminOrderStatus("SOMETHING_NEW").label).not.toMatch(/[A-Z]/)
  })
})

describe("overview, funnel range and support settings", () => {
  it("hides the revenue chart under two months with revenue", () => {
    expect(hasEnoughMonths(undefined)).toBe(false)
    expect(hasEnoughMonths([{ value: 0 }, { value: 500 }])).toBe(false)
    expect(hasEnoughMonths([{ value: 10 }, { value: 0 }, { value: 500 }])).toBe(true)
  })

  it("counts today inside the preset range", () => {
    expect(presetRange(7, new Date(2026, 11, 22))).toEqual({ from: "2026-12-16", to: "2026-12-22" })
    expect(presetRange(30, new Date(2026, 0, 5))).toEqual({ from: "2025-12-07", to: "2026-01-05" })
  })

  it("accepts an all-empty support form and agrees with the server schema", () => {
    expect(supportErrors(DEFAULT_SUPPORT_CONFIG)).toEqual({})
    const cases = [
      { businessWhatsapp: "abc" },
      { businessWhatsapp: "+20 10 1234 5678" },
      { reviewWindowMinutes: 4 },
      { reviewWindowMinutes: 60 },
      { alertEmails: ["not-an-email"] },
      { alertEmails: ["owner@example.com"] },
      { supportHoursAr: "x".repeat(161) },
    ]
    for (const c of cases) {
      const v = { ...DEFAULT_SUPPORT_CONFIG, ...c }
      expect(Object.keys(supportErrors(v)).length === 0, JSON.stringify(c)).toBe(supportConfigSchema.safeParse(v).success)
    }
    expect(splitEmails("a@b.co, c@d.co\nA@b.co ;c@d.co")).toEqual(["a@b.co", "c@d.co", "A@b.co"])
  })
})

describe("one Arabic vocabulary", () => {
  it("names every funnel event and KPI", () => {
    for (const e of FUNNEL_EVENTS) expect(EVENT_LABELS[e], e).toBeTruthy()
    const report = readFileSync("server/analytics/report.ts", "utf8")
    const keys = [...report.matchAll(/\{ key: "(\w+)", from:/g)].map((m) => m[1])
    expect(keys.length).toBeGreaterThan(5)
    for (const k of keys) expect(KPI_LABELS[k], k).toBeTruthy()
  })

  it("names every audited action and record the server writes", () => {
    const src = read(["server", "app/api"]).filter((x) => x.src.includes("writeAudit") || x.src.includes("auditLog.create"))
    const actions = new Set(src.flatMap((x) => [...x.src.matchAll(/action: "([A-Z_]+)"/g)].map((m) => m[1])))
    const entities = new Set(src.flatMap((x) => [...x.src.matchAll(/entity: "(\w+)"/g)].map((m) => m[1])))
    expect(actions.size).toBeGreaterThan(20)
    for (const a of actions) expect(AUDIT_ACTION_LABELS[a], a).toBeTruthy()
    for (const e of entities) expect(AUDIT_ENTITY_LABELS[e], e).toBeTruthy()
    expect(auditActionLabel("BRAND_NEW")).not.toMatch(/[A-Z]/)
    expect(auditEntityLabel("BrandNew")).not.toMatch(/[A-Z]/i)
  }, 30_000)

  it("folds repeats by the same person, and nothing else", () => {
    const row = (action: string, email: string) => ({ action, entity: "PaymentOrder", byUser: { email } })
    const out = foldAudit([row("A", "x"), row("A", "x"), row("A", "y"), row("B", "y"), row("A", "x")])
    expect(out.map((r) => r.count)).toEqual([2, 1, 1, 1])
    expect(foldAudit([])).toEqual([])
  })

  it("links audit rows only to records that have an admin page", () => {
    const id = "a".repeat(24)
    expect(auditHref("PaymentOrder", id)).toBe(`/admin/payments/${id}`)
    expect(auditHref("AdminConfig", id)).toBeNull()
    expect(auditHref("User", "not-an-id")).toBeNull()
  })

  it("keeps «كريدت» and «شركة» out of the admin", () => {
    for (const { f, src } of read(["app/admin", "components/admin-app", "components/admin-console"])) expect(/كريدت|شركة|شركات/.test(src), f).toBe(false)
  })
})

describe("tables on phones", () => {
  it("turns plain rows into labelled cards", () => {
    const html = renderToStaticMarkup(
      <DataTable caption="تجربة" head={["الاسم", "العدد", ""]}>
        {[1, 2].map((n) => (
          <tr key={n}>
            <td>صف {n}</td>
            <td>{n * 10}</td>
            <td>
              <button type="button">افتح</button>
            </td>
          </tr>
        ))}
      </DataTable>,
    )
    expect(html.match(/<article/g)).toHaveLength(2)
    expect(html).toContain("<dt")
    expect(html).toContain("hidden md:block")
  })
})
