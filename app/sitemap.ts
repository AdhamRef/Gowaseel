import type { MetadataRoute } from "next"
import { LANDING_INDUSTRIES } from "@/content/copy"
import { appUrl } from "@/server/env"

/** Public marketing routes only (app/admin/auth areas are excluded). */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = appUrl()
  const now = new Date()
  const page = (path: string, priority: number, changeFrequency: "weekly" | "monthly" | "yearly" = "monthly") => ({ url: `${base}${path}`, lastModified: now, changeFrequency, priority })
  return [
    page("/", 1, "weekly"),
    ...LANDING_INDUSTRIES.map((i) => page(`/for/${i.slug}`, 0.9, "weekly")),
    page("/pricing", 0.8, "weekly"),
    page("/for-individuals", 0.4),
    page("/contact", 0.4),
    page("/about", 0.3, "yearly"),
    page("/privacy", 0.2, "yearly"),
    page("/refund-policy", 0.2, "yearly"),
    page("/delivery-policy", 0.2, "yearly"),
    page("/terms", 0.2, "yearly"),
    page("/acceptable-use", 0.2, "yearly"),
  ]
}
