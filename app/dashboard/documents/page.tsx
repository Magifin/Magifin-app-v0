"use client"

import Link from "next/link"
import { AlertCircle, CheckCircle2, FileText } from "lucide-react"
import { DashboardHeader } from "@/components/dashboard/header"
import { Button } from "@/components/ui/button"
import { getNeededDocuments } from "@/lib/dashboard-items"
import { formatDeclarationYear } from "@/lib/format-declaration-year"
import { buildResumeUrl } from "@/lib/resume-url"
import { useCurrentSimulation } from "@/lib/use-current-simulation"
import { cn } from "@/lib/utils"

export default function DocumentsPage() {
  const { simulation, loading, failed } = useCurrentSimulation()
  const documents = simulation ? getNeededDocuments(simulation.wizard_answers) : []

  return (
    <div>
      <DashboardHeader
        title="Documents"
        description={
          simulation
            ? `Les attestations à garder pour « ${simulation.name} », ${formatDeclarationYear(simulation.tax_year - 1)}.`
            : "Les attestations à garder pour votre déclaration."
        }
      />

      {loading && (
        <div className="flex justify-center py-20">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      )}
      {failed && (
        <p className="text-sm text-destructive">
          Vos documents n&apos;ont pas pu être chargés. Rechargez la page pour réessayer.
        </p>
      )}
      {!loading && !failed && !simulation && (
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            La liste dépend de vos réponses. Commencez une simulation pour la voir.
          </p>
          <Button className="mt-6" asChild>
            <Link href="/wizard?new=true">Commencer une simulation</Link>
          </Button>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {documents.map((doc) => {
          const Icon = doc.filledIn ? CheckCircle2 : AlertCircle
          return (
            <div
              key={doc.id}
              className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-5 shadow-sm"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                <FileText className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="flex-1">
                <p className="font-medium text-card-foreground">{doc.name}</p>
                <p className="text-sm text-muted-foreground">{doc.category}</p>
              </div>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
                  doc.filledIn ? "bg-accent/10 text-accent" : "bg-destructive/10 text-destructive",
                )}
              >
                <Icon className="h-3 w-3" />
                {doc.filledIn ? "Montant indiqué" : "Montant à compléter"}
              </span>
              {!doc.filledIn && (
                <Button variant="outline" size="sm" asChild>
                  <Link href={buildResumeUrl(doc.stepId, simulation?.id)}>Compléter</Link>
                </Button>
              )}
            </div>
          )
        })}
      </div>
      {documents.length > 0 && (
        <p className="mt-6 text-sm text-muted-foreground">
          Vous pourrez bientôt ajouter vos documents ici. En attendant, gardez-les chez vous :
          l&apos;administration peut les demander.
        </p>
      )}
    </div>
  )
}
