import { BackLink } from "@/components/dashboard/back-link"
import { DashboardHeader } from "@/components/dashboard/header"
import { SavingsPlanner } from "@/components/finances/savings-planner"

export default function SavingsPage() {
  return (
    <div>
      <BackLink />
      <DashboardHeader title="Mon épargne" description="Mettez un projet en chiffres, mois par mois." hasMainButton />
      <SavingsPlanner />
    </div>
  )
}
