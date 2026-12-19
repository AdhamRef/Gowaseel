import { existsSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"
import { PARTNERS, TESTIMONIALS } from "@/content/social-proof"
import { HOME } from "@/content/copy"

const pub = (p: string) => path.resolve(__dirname, "../../public", p.replace(/^\//, ""))

/** Social proof must be real, permitted and complete — never invented. */
describe("social proof (content/social-proof.ts)", () => {
  it("every partner has a permission record and an existing logo file", () => {
    for (const p of PARTNERS) {
      expect(p.consent.trim(), p.name).not.toBe("")
      expect(existsSync(pub(p.logo)), p.logo).toBe(true)
    }
  })

  it("every review has a permission record, unique id and existing files; audio comes with a transcript", () => {
    const ids = TESTIMONIALS.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const t of TESTIMONIALS) {
      expect(t.consent.trim(), t.id).not.toBe("")
      expect(t.name.trim() && t.title.trim() && t.quote.trim(), t.id).toBeTruthy()
      if (t.photo) expect(existsSync(pub(t.photo)), t.photo).toBe(true)
      if (t.audio) {
        expect(existsSync(pub(t.audio.src)), t.audio.src).toBe(true)
        expect(t.audio.transcript.trim(), t.id).not.toBe("")
      }
    }
  })
})

describe("landing photos", () => {
  it("every section photo exists and is credited", () => {
    const photos = [HOME.how.photo, HOME.proof.photo, HOME.assurance.photo, HOME.faqAside.photo, HOME.final.photo]
    for (const p of photos) {
      expect(existsSync(pub(p.src)), p.src).toBe(true)
      expect(p.credit).toContain("Unsplash")
    }
    for (const a of HOME.audiences.items) expect(existsSync(pub(a.photo)), a.photo).toBe(true)
    expect(HOME.audiences.credit).toContain("Unsplash")
  })
})
