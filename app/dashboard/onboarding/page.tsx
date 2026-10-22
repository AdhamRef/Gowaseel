import { redirect } from "next/navigation"

/**
 * Retired as an onboarding step (Phase 3): business onboarding is the public
 * campaign funnel (/start). This URL now only opens "new business profile".
 */
export default function DashboardOnboardingPage() {
  redirect("/dashboard/profile?new=1")
}
