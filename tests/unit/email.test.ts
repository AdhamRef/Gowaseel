import { describe, expect, it, vi, afterEach } from "vitest"
import { brandedEmail } from "@/lib/email"
import { sendBrandedMail, setMailerForTests, type MailMessage } from "@/server/notify"

vi.mock("@/server/db", () => ({ prisma: {} }))
afterEach(() => setMailerForTests(null))

describe("branded email", () => {
  it("escapes every input and leaves out empty facts", () => {
    const html = brandedEmail({ title: "<b>t</b>", body: "a<script>", status: "<i>", facts: [["l<", "v<"], ["فاضي", null]], steps: ["s<"], ctaUrl: "https://x.test/?a=1&b=2\"", ctaLabel: "<c>" })
    for (const bad of ["<b>", "<script>", "<i>", "l<<", "v<<", "s<<", "<c>", "فاضي", 'b=2""']) expect(html).not.toContain(bad)
    expect(html).toContain("a=1&amp;b=2&quot;")
    expect(html).toContain('dir="rtl"')
  })

  it("the plain-text copy carries the same facts, and team emails have no support line", async () => {
    const sent: MailMessage[] = []
    setMailerForTests(async (m) => !!sent.push(m))
    const base = { to: "a@test.local", title: "عنوان", body: "نص", link: "/dashboard", kind: "T", facts: [["المبلغ", "399 ج.م"]] as [string, string][], steps: ["حوّل"] }
    expect(await sendBrandedMail(base)).toBe(true)
    expect(await sendBrandedMail({ ...base, internal: true })).toBe(true)
    expect(sent[0].text).toContain("المبلغ: 399 ج.م")
    expect(sent[0].text).toContain("1. حوّل")
    expect(sent[0].text).toContain("/dashboard")
    expect(sent[0].html).toContain("https://wa.me/")
    expect(sent[1].html).not.toContain("wa.me")
  })
})
