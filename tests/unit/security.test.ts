import { describe, expect, it } from "vitest"
import { isBlockedIp, validateUrl } from "@/server/net/safeFetch"
import { extractContacts, isPathAllowedByRobots } from "@/server/discovery/enrich"
import { sniffImageMime, validatePaymentScreenshot } from "@/server/payments/image"
import { parseCsv } from "@/server/discovery/import"
import { mapOutscraperItem, parseOutscraperResponse } from "@/server/providers/adapters/outscraper"
import { mapApifyItem } from "@/server/providers/adapters/apify"
import { mapPlace } from "@/server/providers/adapters/googlePlaces"
import { generateDemoBusinesses } from "@/server/providers/adapters/demo"
import { AppError } from "@/server/errors"
import { makePng } from "../fixtures"

describe("SSRF protection", () => {
  it("blocks private, loopback, link-local, metadata and CGNAT ranges", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1"]) {
      expect(isBlockedIp(ip), ip).toBe(true)
    }
    expect(isBlockedIp("8.8.8.8")).toBe(false)
    expect(isBlockedIp("2606:4700::1111")).toBe(false)
  })
  it("rejects dangerous urls before any request", () => {
    for (const u of ["file:///etc/passwd", "http://localhost/", "http://127.0.0.1/", "http://user:pass@example.com/", "http://example.com:8080/", "http://metadata.google.internal/", "gopher://x"]) {
      expect(() => validateUrl(u), u).toThrow()
    }
    expect(validateUrl("https://example.com/about").hostname).toBe("example.com")
  })
})

describe("robots + contact extraction", () => {
  it("honors robots.txt disallow", () => {
    expect(isPathAllowedByRobots("User-agent: *\nDisallow: /", "/")).toBe(false)
    expect(isPathAllowedByRobots("User-agent: *\nDisallow: /private", "/")).toBe(true)
    expect(isPathAllowedByRobots("User-agent: other\nDisallow: /", "/")).toBe(true)
  })
  it("extracts only same-domain business emails and social links", () => {
    const html = `<a href="mailto:info@acme.com">x</a><a href="mailto:someone@gmail.com">y</a><a href="https://facebook.com/acme">fb</a>`
    expect(extractContacts(html, "acme.com")).toEqual({ emails: ["info@acme.com"], socialLinks: ["https://facebook.com/acme"] })
  })
})

describe("payment screenshot validation", () => {
  const policy = { maxBytes: 5_000_000, maxDimension: 8000, allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"] }
  it("accepts a real PNG and reports dimensions + hash", () => {
    const v = validatePaymentScreenshot(makePng(80, 60), policy)
    expect(v).toMatchObject({ mime: "image/png", ext: "png", width: 80, height: 60 })
    expect(v.sha256).toHaveLength(64)
  })
  it("ignores the declared type and sniffs content", () => {
    expect(sniffImageMime(Buffer.from("<svg onload=alert(1)>"))).toBeNull()
    expect(() => validatePaymentScreenshot(Buffer.from("%PDF-1.4 fake"), policy)).toThrow(AppError)
  })
  it("rejects oversize, tiny and truncated images", () => {
    expect(() => validatePaymentScreenshot(makePng(64, 64), { ...policy, maxBytes: 10 })).toThrow(AppError)
    expect(() => validatePaymentScreenshot(makePng(20, 20), policy)).toThrow(AppError)
    expect(() => validatePaymentScreenshot(makePng(9000, 60), policy)).toThrow(AppError)
    expect(() => validatePaymentScreenshot(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]), policy)).toThrow(AppError)
  })
  it("rejects polyglot images with script markup", () => {
    const png = makePng(64, 64)
    const poly = Buffer.concat([png.subarray(0, 33), Buffer.from("<script>alert(1)</script>"), png.subarray(33)])
    expect(() => validatePaymentScreenshot(poly, policy)).toThrow(AppError)
  })
})

describe("CSV import parser", () => {
  it("handles quotes, commas, CRLF and BOM", () => {
    expect(parseCsv('﻿name,phone\r\n"A, Inc","010 ""1"""\r\nB,2\n')).toEqual([["name", "phone"], ["A, Inc", '010 "1"'], ["B", "2"]])
  })
})

describe("provider adapter contracts (mocked vendor payloads)", () => {
  it("maps Outscraper results", () => {
    const items = parseOutscraperResponse({ data: [[{ name: "مطعم", phone: "+20 100 123 4567", site: "https://x.com", full_address: "مدينة نصر، القاهرة", place_id: "pid1", latitude: 30, longitude: 31, category: "Restaurant" }]] })
    const m = mapOutscraperItem(items[0])
    expect(m).toMatchObject({ externalId: "pid1", name: "مطعم", website: "https://x.com", lat: 30, lng: 31 })
    expect(() => parseOutscraperResponse({ nope: 1 })).toThrow()
  })
  it("maps Apify actor items", () => {
    expect(mapApifyItem({ title: "Cafe", phoneUnformatted: "+201001234567", website: "https://c.com", placeId: "p2", location: { lat: 1, lng: 2 }, categoryName: "Cafe" })).toMatchObject({ externalId: "p2", phones: ["+201001234567"], lat: 1 })
    expect(mapApifyItem({})).toBeNull()
  })
  it("maps Google Places (New) results", () => {
    expect(mapPlace({ id: "g1", displayName: { text: "X" }, internationalPhoneNumber: "+20 2 2345 6789", location: { latitude: 3, longitude: 4 }, types: ["restaurant"] })).toMatchObject({ externalId: "g1", name: "X", lat: 3 })
  })
  it("demo fixtures are labeled, non-dialable and deterministic", () => {
    const a = generateDemoBusinesses("seed", "restaurants", { governorateKey: "cairo", cityKey: "cairo-city", districtKey: null }, null)
    const b = generateDemoBusinesses("seed", "restaurants", { governorateKey: "cairo", cityKey: "cairo-city", districtKey: null }, null)
    expect(a).toEqual(b)
    expect(a.every((x) => x.name.startsWith("[تجريبي]"))).toBe(true)
    expect(a.flatMap((x) => x.phones).every((p) => p.startsWith("DEMO-"))).toBe(true)
    expect(a.filter((x) => x.website).every((x) => x.website!.endsWith(".example.com"))).toBe(true)
  })
})
