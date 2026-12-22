import { PlansList } from "@/components/dashboard-app/plans-list"

// Same title as PlansList's header («خطط الاستهداف»); a literal because plans-list is a client module.
export const metadata = { title: "خطط الاستهداف" }

export default function PlansPage() {
  return <PlansList />
}
