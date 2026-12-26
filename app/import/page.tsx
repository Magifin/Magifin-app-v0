"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { AccountDropdown } from "@/components/account-dropdown"
import { ChooseDocument } from "@/components/import/choose-document"
import { ShowInMenu } from "@/components/dashboard/show-in-menu"
import { ReviewImport } from "@/components/import/review-import"
import { useAuth } from "@/lib/auth-context"
import { requestJson } from "@/lib/request-json"
import type { Simulation } from "@/lib/supabase/types"
import { cn } from "@/lib/utils"
import { wizardStore } from "@/lib/wizard-store"
import type { ImportedAnswers, StartedSimulation } from "@/lib/wizard/import"

/** The simulation to complete, opened in the wizard so that it can be saved again */
async function openSimulation(simulationId: string | null): Promise<StartedSimulation> {
  if (simulationId) {
    const { simulation } = await requestJson<{ simulation: Simulation }>(`/api/simulations/${simulationId}`)
    const { wizard_answers: saved, tax_year, updated_at } = simulation
    wizardStore.editSimulation({
      id: simulationId,
      savedAt: updated_at,
      answers: { ...saved, taxYear: saved.taxYear ?? tax_year },
    })
    // A refresh continues with the changes made since
    window.history.replaceState(null, "", "/import?current=true")
  } else {
    wizardStore.hydrate()
  }
  const { answers, completedStepIds, editingSimulationId } = wizardStore.getSnapshot()
  return { answers, answeredSteps: completedStepIds, isSaved: editingSimulationId !== null }
}

function ImportContent() {
  const { user, isLoading } = useAuth()
  const searchParams = useSearchParams()
  const [simulationId] = useState(searchParams.get("simulationId"))
  const [isUpdate] = useState(simulationId !== null || searchParams.get("current") === "true")
  const [started, setStarted] = useState<StartedSimulation | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [imported, setImported] = useState<ImportedAnswers | null>(null)
  const hasOpened = useRef(false)

  useEffect(() => {
    // The draft of another account is erased once the session is known
    if (!isUpdate || isLoading || hasOpened.current) return
    hasOpened.current = true
    openSimulation(simulationId)
      .then(setStarted)
      .catch((e: Error) => setError(e.message))
  }, [isUpdate, isLoading, simulationId])

  const editingId = started ? wizardStore.getSnapshot().editingSimulationId : simulationId

  const show = (next: ImportedAnswers | null) => {
    setImported(next)
    window.scrollTo(0, 0)
  }

  return (
    <div className="min-h-screen bg-background">
      <ShowInMenu simulationId={editingId} />
      <header className={cn("px-4 sm:px-6", user ? "pt-6 lg:pt-8" : "border-b border-border/50 py-4")}>
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
          <Link
            href={isUpdate ? "/wizard" : user ? "/dashboard/simulations" : "/"}
            className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            {isUpdate ? "Retour à mes réponses" : user ? "Toutes mes simulations" : "Retour"}
          </Link>
          <div className="hidden lg:block">
            <AccountDropdown />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-6 py-10">
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : isUpdate && !started ? (
          <p className="text-sm text-muted-foreground">Ouverture de votre simulation…</p>
        ) : imported ? (
          <ReviewImport imported={imported} started={started} onRestart={() => show(null)} />
        ) : (
          <ChooseDocument onRead={show} isStarted={isUpdate} />
        )}
      </main>
    </div>
  )
}

export default function ImportPage() {
  return (
    <Suspense>
      <ImportContent />
    </Suspense>
  )
}
