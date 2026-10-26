import { requireAdmin } from "@/lib/auth-utils"
import { DataCenterConsole } from "@/components/admin-console/data-center/console"

export const metadata = { title: "مركز البيانات — الإدارة" }

export default async function AdminDataCenterPage() {
  const user = await requireAdmin()
  return <DataCenterConsole canEdit={user.role === "ADMIN"} />
}
