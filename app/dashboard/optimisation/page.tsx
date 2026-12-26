"use client"

import Link from "next/link"
import { useEffect, useState, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { Calculator, AlertCircle, ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getMissingParts } from "@/lib/optimisations"
import { buildFolderUrl } from "@/lib/resume-url"
import { useTaxResult } from "@/lib/use-tax-result"
import { LAST_VIEWED_KEY, useWizard } from "@/lib/wizard-store"
import { AdvantageOverview } from "@/components/results/advantage-overview"
import { OpportunityList } from "@/components/results/opportunity-list"
import { OptimisationSections } from "@/components/results/optimisation-sections"
import type { Simulation } from "@/lib/supabase/types"
import { UnsavedSimulationBanner } from "@/components/unsaved-simulation-banner"
import { DashboardHeader } from "@/components/dashboard/header"

function OptimisationContent() {
  const searchParams = useSearchParams()
  const simulationId = searchParams.get("simulationId") // Contextual: specific simulation ID
  
  const { state } = useWizard()
  const hasWizardData = state.completedStepIds.length > 0
  const [currentSimulation, setCurrentSimulation] = useState<Simulation | null>(null)
  const [isLoadingSimulation, setIsLoadingSimulation] = useState(true)
  // Fetch simulation: contextual (by ID) or global (latest) or last viewed
  useEffect(() => {
    const fetchSimulation = async () => {
      try {
        let idToFetch = simulationId
        
        // If no simulationId in URL, try to use lastViewedSimulationId
        if (!idToFetch && typeof window !== "undefined") {
          idToFetch = localStorage.getItem(LAST_VIEWED_KEY)
        }
        
        if (idToFetch) {
          // CONTEXTUAL: Fetch specific simulation by ID
          const res = await fetch(`/api/simulations/${idToFetch}`)
          const data = await res.json()
          if (res.ok && data.simulation) {
            setCurrentSimulation(data.simulation)
            // Update last viewed when fetching by ID
            localStorage.setItem(LAST_VIEWED_KEY, idToFetch)
          } else {
            // Fallback to latest if ID is invalid
            const listRes = await fetch("/api/simulations/list")
            const listData = await listRes.json()
            if (listRes.ok && listData.simulations && listData.simulations.length > 0) {
              setCurrentSimulation(listData.simulations[0])
            }
          }
        } else {
          // GLOBAL: Fetch latest simulation
          const res = await fetch("/api/simulations/list")
          const data = await res.json()
          if (res.ok && data.simulations && data.simulations.length > 0) {
            setCurrentSimulation(data.simulations[0])
          }
        }
      } catch (error) {
        console.error("Error fetching simulation:", error)
      } finally {
        setIsLoadingSimulation(false)
      }
    }

    fetchSimulation()
  }, [simulationId])

  // A saved simulation comes first, then the answers of the wizard
  const hasData = currentSimulation || hasWizardData
  const activeAnswers = currentSimulation?.wizard_answers ?? (hasWizardData ? state.answers : null)
  const {
    mapping,
    result,
    report,
    loading: isComputingTax,
    error,
  } = useTaxResult(isLoadingSimulation ? null : activeAnswers)
  const missingParts = getMissingParts(result)

  // PATCH 5: Determine effective simulation ID for back link
  const effectiveSimulationId = simulationId ?? currentSimulation?.id

  return (
    <div>
      {/* Back navigation - preserve simulationId if present */}
      <Link
        href={effectiveSimulationId ? buildFolderUrl(effectiveSimulationId) : "/results"}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Voir mes résultats
      </Link>

      <DashboardHeader
        title="Optimisation fiscale"
        description={currentSimulation
          ? `Détail de vos déductions (simulation du ${new Date(currentSimulation.created_at).toLocaleDateString("fr-BE")})`
          : "Détail de vos déductions et réductions identifiées."}
      />

      <div>
        <UnsavedSimulationBanner />

        {isLoadingSimulation || isComputingTax ? (
        <div className="flex items-center justify-center py-20">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : !hasData ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <AlertCircle className="h-6 w-6 text-muted-foreground" />
          </div>
          <h2 className="font-[family-name:var(--font-heading)] text-lg font-semibold text-card-foreground">
            {"Aucune analyse effectuée"}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {"Répondez au questionnaire pour découvrir vos optimisations fiscales potentielles."}
          </p>
          <Button className="mt-6" asChild>
            <Link href="/wizard?new=true">
              <Calculator className="mr-2 h-4 w-4" />
              {"Commencer l'analyse"}
            </Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {(error || (mapping && mapping.status !== "ready")) && (
            <p className="mb-6 rounded-lg border border-border/60 bg-muted/30 p-4 text-sm text-foreground">
              {error ?? (mapping && mapping.status !== "ready" ? mapping.message : "")}
            </p>
          )}
          {missingParts.length > 0 && (
            <p className="mb-6 rounded-lg border border-border/60 bg-muted/30 p-4 text-sm text-foreground">
              Pas encore compris dans ce calcul : {missingParts.join(" ; ")}.
            </p>
          )}
          {report && <AdvantageOverview summary={report.summary} />}
          {report && activeAnswers && (
            <OpportunityList
              report={report}
              taxYear={activeAnswers.taxYear ?? 0}
              simulationId={currentSimulation?.id}
            />
          )}
          {activeAnswers && (
            <OptimisationSections
              answers={activeAnswers}
              result={result}
              simulationId={currentSimulation?.id}
            />
          )}

          {/* View full simulation button */}
          {currentSimulation && (
            <div className="mt-8 flex justify-center">
              <Button variant="outline" asChild>
                <Link href={`/dashboard/simulations/${currentSimulation.id}`}>
                  <ArrowLeft className="mr-2 h-4 w-4 rotate-180" />
                  Voir tous les détails de la simulation
                </Link>
              </Button>
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  )
}

export default function OptimisationPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    }>
      <OptimisationContent />
    </Suspense>
  )
}
