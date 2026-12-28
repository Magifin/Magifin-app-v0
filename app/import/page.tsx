"use client"

import { Suspense, useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { AccountDropdown } from "@/components/account-dropdown"
import { ChooseDocument } from "@/components/import/choose-document"
import { ShowInMenu, ShowParentInMenu } from "@/components/dashboard/show-in-menu"
import { StartedDraftChoice } from "@/components/started-draft-choice"
import { ReviewImport } from "@/components/import/review-import"
import { useAuth } from "@/lib/auth-context"
import { requestJson } from "@/lib/request-json"
import { takeTaxReturn } from "@/lib/tax-form/hand-over"
import { buildFolderUrl, buildImportUrl, readImportOrigin, type ImportOrigin } from "@/lib/resume-url"
import type { Simulation } from "@/lib/supabase/types"
import { useDocuments } from "@/lib/use-documents"
import { cn } from "@/lib/utils"
import { wizardStore } from "@/lib/wizard-store"
import type { ImportedAnswers, StartedSimulation } from "@/lib/wizard/import"

/** The simulation to complete, opened in the wizard so that it can be saved again */
async function openSimulation(simulationId: string | null): Promise<StartedSimulation> {
  if (simulationId && !wizardStore.resumeChanges(simulationId)) {
    const { simulation } = await requestJson<{ simulation: Simulation }>(`/api/simulations/${simulationId}`)
    const { wizard_answers: saved, tax_year, updated_at } = simulation
    wizardStore.editSimulation({
      id: simulationId,
      savedAt: updated_at,
      answers: { ...saved, taxYear: saved.taxYear ?? tax_year },
    })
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
  /** The document goes to a simulation that exists, not to a new one */
  const [isUpdate, setIsUpdate] = useState(simulationId !== null || searchParams.get("current") === "true")
  const [from] = useState(readImportOrigin(searchParams.get("from")))
  const [started, setStarted] = useState<StartedSimulation | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [imported, setImported] = useState<ImportedAnswers | null>(null)
  const [readFile, setReadFile] = useState<File | null>(null)
  const files = useDocuments(user !== null)
  const [chosenFile, setChosenFile] = useState<File | null>(null)
  /** Someone who starts or opens another simulation decides first about the answers that are not saved */
  const [isAsking, setIsAsking] = useState(false)
  const hasOpened = useRef(false)
  const isLeaving = useRef(false)

  const open = useCallback(
    (id: string | null, isExisting: boolean) => {
      setIsAsking(false)
      setIsUpdate(isExisting)
      const file = takeTaxReturn()
      if (!isExisting) {
        setChosenFile(file)
        return
      }
      openSimulation(id)
        .then((opened) => {
          // A refresh continues with the changes made since. A change of address would stop a click on "Retour".
          if (id && !isLeaving.current) window.history.replaceState(null, "", buildImportUrl(undefined, from))
          setChosenFile(file)
          setStarted(opened)
        })
        .catch((e: Error) => setError(e.message))
    },
    [from],
  )

  useEffect(() => {
    // The draft of another account is erased once the session is known
    if (isLoading || hasOpened.current) return
    hasOpened.current = true
    if (wizardStore.wouldLoseDraft(simulationId) && (simulationId || !isUpdate)) setIsAsking(true)
    else open(simulationId, isUpdate)
  }, [isUpdate, isLoading, simulationId, open])

  const editingId = started ? wizardStore.getSnapshot().editingSimulationId : simulationId

  const backLinks: Record<ImportOrigin, { href: string; label: string } | null> = {
    dashboard: { href: "/dashboard", label: "Retour à mon espace" },
    documents: { href: "/dashboard/documents", label: "Retour à mes documents" },
    folder: editingId ? { href: buildFolderUrl(editingId), label: "Retour à ma déclaration" } : null,
    folderDocuments: editingId
      ? { href: buildFolderUrl(editingId, "documents"), label: "Retour à mes documents" }
      : null,
    wizard: { href: "/wizard", label: "Retour au questionnaire" },
    results: { href: "/results", label: "Retour à mon résultat" },
  }
  const back =
    (from && backLinks[from]) ??
    (isUpdate
      ? { href: "/wizard", label: "Retour à mes réponses" }
      : user
        ? { href: "/dashboard/simulations", label: "Toutes mes simulations" }
        : { href: "/", label: "Retour" })

  const show = (next: ImportedAnswers | null, file: File | null = null) => {
    setImported(next)
    setReadFile(file)
    setChosenFile(null)
    window.scrollTo(0, 0)
  }

  return (
    <div className="min-h-screen bg-background">
      {from === "documents" ? (
        <ShowParentInMenu href="/dashboard/documents" />
      ) : (
        <ShowInMenu simulationId={editingId} />
      )}
      <header className={cn("px-4 sm:px-6", user ? "pt-6 lg:pt-8" : "border-b border-border/50 py-4")}>
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
          <Link
            href={back.href}
            onClick={() => {
              isLeaving.current = true
            }}
            className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            {back.label}
          </Link>
          <div className="hidden lg:block">
            <AccountDropdown />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-6 py-10">
        {isAsking ? (
          <StartedDraftChoice
            isOther={simulationId !== null}
            resumeLabel="Ajouter mon document à celle-ci"
            onResume={() => open(null, true)}
            onReplace={() => open(simulationId, simulationId !== null)}
          />
        ) : error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : isUpdate && !started ? (
          <p className="text-sm text-muted-foreground">Ouverture de votre simulation…</p>
        ) : imported && readFile ? (
          <ReviewImport
            imported={imported}
            started={started}
            file={readFile}
            files={user ? files : undefined}
            onRestart={() => show(null)}
          />
        ) : (
          <ChooseDocument onRead={show} isSignedIn={user !== null} isStarted={isUpdate} file={chosenFile} />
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
