import { BackLink } from "@/components/dashboard/back-link"
import { DashboardHeader } from "@/components/dashboard/header"

// The calculator in components/finances/savings-planner.tsx waits for the complete version of "Mes finances"
export default function SavingsPage() {
  return (
    <div>
      <BackLink />
      <DashboardHeader title="Mes finances" description="En développement, bientôt disponible." hasMainButton />
      <section className="max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-card-foreground">
          Ce que nous préparons
        </h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-foreground">
          <li>Votre budget, mois par mois.</li>
          <li>Votre épargne, avec un objectif clair.</li>
          <li>Votre patrimoine, au même endroit.</li>
        </ul>
      </section>
    </div>
  )
}
