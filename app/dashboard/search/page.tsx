import { redirect } from "next/navigation"

/**
 * Old "search builder" URL. Everything now goes through the single campaign
 * builder; query params (templates, prompts, deep links) are kept as-is.
 */
export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(sp)) {
    if (typeof v === "string") qs.set(k, v)
    else if (Array.isArray(v) && v[0]) qs.set(k, v[0])
  }
  const s = qs.toString()
  redirect(`/dashboard/campaigns/new${s ? `?${s}` : ""}`)
}
