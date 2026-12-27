"use client"

import { useState, useEffect, useMemo, use } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  Trash2,
  Copy,
  Edit3,
  Lock,
} from "lucide-react"
import { AccountDropdown } from "@/components/account-dropdown"
import { Button } from "@/components/ui/button"
import { EditAnswers } from "@/components/results/edit-answers"
import { FolderTabs } from "@/components/folder/folder-tabs"
import { formatMoney } from "@/lib/formatMoney"
import { applyAmounts, type EditAmount } from "@/lib/answer-edit"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { setOpenSimulation } from "@/lib/open-simulation"
import { LAST_VIEWED_KEY, withDefaultAnswers, wizardStore } from "@/lib/wizard-store"
import { buildResumeUrl } from "@/lib/resume-url"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"
import type { Simulation } from "@/lib/supabase/types"
import { useTaxResult } from "@/lib/use-tax-result"
import { UnsavedSimulationBanner } from "@/components/unsaved-simulation-banner"
import { formatDeclarationYear } from "@/lib/format-declaration-year"
import {
  DeleteSimulationDialog,
  RenameSimulationDialog,
} from "@/components/dashboard/simulation-dialogs"
import { RequestError, requestJson } from "@/lib/request-json"

export default function SimulationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()
  const { user, isLoading: authLoading } = useAuth()

  const [simulation, setSimulation] = useState<Simulation | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const {
    result: liveResult,
    report,
    mapping,
    loading: isComputingTax,
    error: taxError,
    latest,
  } = useTaxResult(simulation?.wizard_answers ?? null)
  const answers = useMemo(() => withDefaultAnswers(simulation?.wizard_answers ?? {}), [simulation])
  const [isEditing, setIsEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isDuplicating, setIsDuplicating] = useState(false)
  const [duplicateError, setDuplicateError] = useState<string | null>(null)
  const [isRenaming, setIsRenaming] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  /** The answers that were just changed on this page */
  const [changedHere, setChangedHere] = useState<Simulation["wizard_answers"] | null>(null)

  const name = simulation?.name
  const taxYear = simulation?.tax_year
  useEffect(() => {
    if (!name || !taxYear) return
    setOpenSimulation({ id, name, taxYear })
    return () => setOpenSimulation(null)
  }, [id, name, taxYear])

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push(`/auth/login?redirect=/dashboard/simulations/${id}`)
      return
    }

    const fetchSimulation = async () => {
      setIsLoading(true)
      setError(null)
      try {
        const data = await requestJson<{ simulation: Simulation }>(`/api/simulations/${id}`)
        setSimulation(data.simulation)
        // Track as last viewed so dashboard and optimisation default to this simulation
        localStorage.setItem(LAST_VIEWED_KEY, id)
      } catch (e) {
        setError((e as Error).message)
      } finally {
        setIsLoading(false)
      }
    }

    fetchSimulation()
  }, [id, user, authLoading, router])

  const handleDuplicate = async () => {
    setIsDuplicating(true)
    setDuplicateError(null)
    try {
      const { simulation: copy } = await requestJson<{ simulation: Simulation }>(
        "/api/simulations/duplicate",
        "POST",
        { simulationId: id },
      )
      router.push(`/dashboard/simulations/${copy.id}`)
    } catch (e) {
      setDuplicateError(`La simulation n'a pas pu être dupliquée. ${(e as Error).message}`)
      setIsDuplicating(false)
    }
  }

  const editAmount: EditAmount = async (amountId, boxes) => {
    if (!simulation) return
    let saved: Simulation
    try {
      ;({ simulation: saved } = await requestJson<{ simulation: Simulation }>("/api/simulations/save", "POST", {
        simulation_id: id,
        saved_at: simulation.updated_at,
        wizard_answers: applyAmounts(withDefaultAnswers(simulation.wizard_answers), amountId, boxes),
      }))
    } catch (e) {
      const isConflict = e instanceof RequestError && e.status === 409
      throw isConflict ? new Error(`${e.message} Rechargez la page.`) : e
    }
    wizardStore.followSaved({ id, savedAt: saved.updated_at, answers: saved.wizard_answers })
    setChangedHere(saved.wizard_answers)
    setSimulation(saved)
  }

  const formatDate = (dateStr: string) => {
    return new Intl.DateTimeFormat("fr-BE", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(dateStr))
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <p className="text-muted-foreground">Redirection en cours...</p>
      </div>
    )
  }

  // After a change on this page, the earlier answers and their result stay until the new result is there
  const isUpdating = isComputingTax && !!latest && changedHere === simulation?.wizard_answers
  const shown = isUpdating
    ? { answers: withDefaultAnswers(latest.answers), result: latest.result, report: latest.report }
    : { answers, result: liveResult, report }

  if (isLoading || (isComputingTax && !isUpdating)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  const topRow = (
    <div className="flex items-center justify-between gap-4">
      <Link
        href="/dashboard/simulations"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Toutes mes simulations
      </Link>
      {/* On smaller screens the bar at the top of the page has it */}
      <div className="hidden lg:block">
        <AccountDropdown />
      </div>
    </div>
  )

  if (error || !simulation) {
    return (
      <div className="mx-auto max-w-4xl">
        {topRow}
        <p role="alert" className="py-20 text-center text-destructive">
          {error || "Simulation non trouvée"}
        </p>
      </div>
    )
  }

  const { report: shownReport } = shown
  const isPaid = shownReport?.level === "paid"
  // Paid for another declaration, not for this one
  const isOtherYear = !isPaid && !!shownReport?.unlockedYears?.length

  return (
    <div className="mx-auto max-w-4xl">
      <UnsavedSimulationBanner />
      {topRow}

      <div className="mt-3 mb-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold break-words text-foreground sm:text-3xl">
              {simulation.name}
            </h1>
            {shownReport && (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-foreground",
                  isPaid ? "bg-accent/20" : "bg-foreground/10",
                )}
              >
                {isOtherYear && <Lock className="h-3.5 w-3.5" aria-hidden />}
                {isPaid ? "Débloquée" : isOtherYear ? "Pas encore débloquée" : "Compte gratuit"}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatDeclarationYear(simulation.tax_year - 1)}, créée le {formatDate(simulation.created_at)}
          </p>
        </div>
        <Button
          variant="outline"
          className="shrink-0"
          aria-expanded={isEditing}
          onClick={() => setIsEditing((open) => !open)}
        >
          <Edit3 className="mr-2 h-4 w-4" />
          Modifier mes réponses
        </Button>
      </div>

      {isEditing && (
        <div className="mb-6">
          <EditAnswers answers={answers} simulationId={id} />
        </div>
      )}

      {shown.result && shownReport ? (
        <FolderTabs
          simulationId={id}
          savedProgress={simulation.wizard_answers.filing}
          answers={shown.answers}
          result={shown.result}
          report={shownReport}
          mapping={isUpdating ? mapWizardAnswers(shown.answers) : mapping}
          onEditAmount={editAmount}
        />
      ) : (
        <section className="rounded-2xl bg-card p-6 shadow-sm sm:p-10">
          <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">
            Cette simulation doit être complétée
          </h2>
          <p className="mt-2 text-foreground">
            {mapping && mapping.status !== "ready"
              ? mapping.message
              : (taxError ?? "Le calcul n'a pas pu être effectué. Rechargez la page pour réessayer.")}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Ancien résultat, calculé avec d&apos;anciennes règles :{" "}
            {simulation.tax_result.refundOrBalance < 0 ? "à payer" : "remboursement de"}{" "}
            {formatMoney(Math.abs(simulation.tax_result.refundOrBalance))}.
          </p>
          {mapping?.status === "incomplete" && (
            <Button className="mt-5" asChild>
              <Link href={buildResumeUrl(mapping.stepId, id)}>Compléter</Link>
            </Button>
          )}
        </section>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => setIsRenaming(true)}>
          <Edit3 className="mr-2 h-4 w-4" />
          Renommer
        </Button>
        <Button variant="ghost" size="sm" onClick={handleDuplicate} disabled={isDuplicating}>
          <Copy className="mr-2 h-4 w-4" />
          {isDuplicating ? "Duplication..." : "Dupliquer pour un essai"}
        </Button>
        <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setIsDeleting(true)}>
          <Trash2 className="mr-2 h-4 w-4" />
          Supprimer
        </Button>
      </div>
      {duplicateError && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {duplicateError}
        </p>
      )}

      <RenameSimulationDialog
        simulation={isRenaming ? simulation : null}
        onClose={() => setIsRenaming(false)}
        onRenamed={(_, name) => setSimulation((prev) => prev && { ...prev, name })}
      />
      <DeleteSimulationDialog
        simulationId={isDeleting ? id : null}
        onClose={() => setIsDeleting(false)}
        onDeleted={() => router.push("/dashboard/simulations")}
      />
    </div>
  )
}
