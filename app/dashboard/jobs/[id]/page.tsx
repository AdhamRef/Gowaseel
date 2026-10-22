import { redirect } from "next/navigation"

/** A search *is* its table now — progress, details and results live on one screen. */
export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  redirect(`/dashboard/results/${encodeURIComponent(id)}`)
}
