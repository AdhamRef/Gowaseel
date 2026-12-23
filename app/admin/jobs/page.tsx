import { JobsList } from "@/components/admin-console/jobs-console"

export const metadata = { title: "الحملات — الإدارة" }

export default async function AdminJobsPage({ searchParams }: { searchParams: Promise<{ status?: string | string[] }> }) {
  const { status } = await searchParams
  return <JobsList initialStatus={typeof status === "string" ? status : ""} />
}
