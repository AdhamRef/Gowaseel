import type { MetadataRoute } from "next"
import { appUrl } from "@/server/env"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/dashboard", "/admin", "/api", "/onboarding", "/auth"] }],
    sitemap: `${appUrl()}/sitemap.xml`,
  }
}
