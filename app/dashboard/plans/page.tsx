import { PLAN } from "@/content/copy"
import { PlansList } from "@/components/dashboard-app/plans-list"

export const metadata = { title: PLAN.list.title }

export default function PlansPage() {
  return <PlansList />
}
