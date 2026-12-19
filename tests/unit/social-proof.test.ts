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

  it("landing street photos exist and are labelled as illustration with credits", () => {
    for (const p of HOME.streets.photos) expect(existsSync(pub(p.src)), p.src).toBe(true)
    expect(HOME.streets.caption).toMatch(/للتوضيح/)
    expect(HOME.streets.credit).toMatch(/Unsplash/)
  })
})

describe("landing photos", () => {
  it("use-case and final-CTA photos exist and are credited", () => {
    const photos = [...HOME.useCases.items.map((u) => u.photo), HOME.final.photo]
    for (const p of photos) {
      expect(existsSync(pub(p.src)), p.src).toBe(true)
      expect(p.credit).toContain("Unsplash")
    }
  })
})
