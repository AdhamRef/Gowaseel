import { redirect } from "next/navigation"

/** Orders live inside the credits & billing page (الكريدت والفواتير). */
export default function BillingPage() {
  redirect("/dashboard/credits#orders")
}
