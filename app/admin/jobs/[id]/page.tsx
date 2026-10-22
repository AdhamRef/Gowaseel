import { JobDetail } from "@/components/admin-console/job-detail"

export const metadata = { title: "تفاصيل البحث — الإدارة" }

export default async function AdminJobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <JobDetail id={id} />
}
