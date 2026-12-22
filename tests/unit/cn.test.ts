import { describe, expect, it } from "vitest"
import { cn } from "@/lib/utils"

describe("cn", () => {
  it("keeps a custom type-scale size together with a text colour", () => {
    expect(cn("text-meta text-primary")).toBe("text-meta text-primary")
    expect(cn("text-h1", "text-foreground")).toBe("text-h1 text-foreground")
  })
  it("still lets a later size override an earlier one", () => {
    expect(cn("text-sm", "text-h2")).toBe("text-h2")
    expect(cn("text-primary", "text-destructive")).toBe("text-destructive")
  })
})
