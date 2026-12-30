"use client"

import { useCallback, useEffect, useState, type ReactNode } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { ArrowRight, Edit3 } from "lucide-react"
import { AnswerList } from "@/components/results/answer-list"
import { EditAnswers } from "@/components/results/edit-answers"
import { PensionPlan } from "@/components/insurance/overview"
import { RequestButton } from "@/components/insurance/request-button"
import { ResultAmount } from "@/components/results/result-amount"
import { SaveConflict } from "@/components/results/save-conflict"
import { PartnerTag } from "@/components/results/tag"
import { BalanceAmount, TaxPicture } from "@/components/results/tax-breakdown"
import { VisitorDocuments } from "@/components/results/visitor-documents"
import { NextStages, VisitorAdvantages } from "@/components/results/visitor-advantages"
import { Button } from "@/components/ui/button"
import { Fold } from "@/components/ui/fold"
import { useAuth } from "@/lib/auth-context"
import { describeSituation } from "@/lib/answer-summary"
import type { WizardMapping } from "@/lib/fiscal/belgium/household/from-wizard"
import { LOGIN_URL } from "@/lib/offers"
import { buildFolderUrl, buildResumeUrl } from "@/lib/resume-url"
import { SaveConflictError, saveDraft } from "@/lib/save-draft"
import { useTaxResult } from "@/lib/use-tax-result"
import { getFirstOpenStepId } from "@/lib/wizard/open-questions"
import { getUncoveredCases } from "@/lib/wizard/answers"
import { LAST_VIEWED_KEY, getLastCompletedStepId, useWizard, wizardStore } from "@/lib/wizard-store"

const Loading = ({ text }: { text: string }) => (
  <div role="status" className="flex flex-col items-center gap-4 py-24 text-sm text-muted-foreground">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    {text}
  </div>
)

function Header({ isVisitor, editUrl }: { isVisitor: boolean; editUrl: string }) {
  return (
    <header className="border-b border-border/50 px-4 py-4 sm:px-6">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <Link href="/" className="flex items-center gap-2 transition-opacity hover:opacity-80">
          <span className="font-[family-name:var(--font-heading)] text-lg font-bold tracking-tight text-foreground">
            Magifin
          </span>
        </Link>
        <nav className="order-last flex w-full items-center gap-4 text-sm text-muted-foreground sm:order-none sm:w-auto">
          <Link href={editUrl} className="flex items-center gap-2 transition-colors hover:text-foreground">
            <Edit3 className="h-4 w-4" />
            Modifier
          </Link>
          <span className="text-border">|</span>
          <Link href="/" className="transition-colors hover:text-foreground">
            Accueil
          </Link>
        </nav>
        {isVisitor && (
          <Link
            href={LOGIN_URL}
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Se connecter
          </Link>
        )}
      </div>
    </header>
  )
}

/** Why there is no result yet, and the question to answer */
function Unfinished({ mapping }: { mapping: Exclude<WizardMapping, { status: "ready" }> }) {
  const { state, setAnswer } = useWizard()
  const { taxYear } = state.answers
  const isCheck = state.answers.earlierAnswers !== null
  const isIncomeMissing = !isCheck && mapping.status === "incomplete" && ["revenu", "activity", "otherIncome"].includes(mapping.stepId)
  const isUncovered = mapping.status === "unsupported" && Boolean(getUncoveredCases(state.answers)?.length)
  return (
    <section>
      <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold text-balance text-foreground">
        {isUncovered
          ? "Magifin ne calcule pas encore votre situation"
          : mapping.status === "unsupported"
            ? "Bientôt disponible"
            : "Complétez vos informations"}
      </h1>
      <p className="mt-3 text-muted-foreground">{mapping.message}</p>
      {isUncovered && (
        <Button variant="outline" className="mt-5" asChild>
          <Link href={buildResumeUrl("activity")}>Modifier mes réponses</Link>
        </Button>
      )}
      {mapping.status === "incomplete" && (
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild>
            <Link href={buildResumeUrl(mapping.stepId)}>
              {isIncomeMissing ? "Indiquer mes revenus" : isCheck ? "Vérifier mes réponses" : "Compléter"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          {isIncomeMissing && (
            <Button variant="outline" onClick={() => setAnswer("noIncome", true)}>
              Je n&apos;ai eu aucun revenu{taxYear ? ` en ${taxYear - 1}` : ""}
            </Button>
          )}
        </div>
      )}
    </section>
  )
}

/**
 * The page after the questionnaire. A visitor sees the first result here. For someone signed in, the
 * result is saved and opens as a folder in the personal space, so there is only one place to look.
 */
export function ResultsContent() {
  const router = useRouter()
  // Older links open a saved simulation on this page
  const linkedId = useSearchParams().get("simulationId")
  const { user, isLoading: authLoading } = useAuth()
  const { state, hasUnsavedChanges } = useWizard()
  const { answers, editingSimulationId, completedStepIds } = state
  const { mapping, result, report, error } = useTaxResult(linkedId ? null : answers)
  const [saveError, setSaveError] = useState<Error | null>(null)
  const isSignedIn = !!user
  const hasResult = !!result
  const isEmpty = completedStepIds.length === 0

  useEffect(() => {
    if (linkedId) router.replace(buildFolderUrl(linkedId))
    else wizardStore.hydrate()
  }, [linkedId, router])

  // A visitor who signs in later finds this simulation in their account
  useEffect(() => {
    if (hasResult) wizardStore.markResultSeen()
  }, [hasResult])

  const openFolder = useCallback(async () => {
    setSaveError(null)
    try {
      const { editingSimulationId: id, returnTab } = wizardStore.getSnapshot()
      const folderId = id && !wizardStore.hasUnsavedChanges() ? id : await saveDraft()
      router.replace(buildFolderUrl(folderId, returnTab ?? undefined))
    } catch (e) {
      setSaveError(e as Error)
    }
  }, [router])

  // The server calculates the tax again before it saves. After a failure, the person tries again.
  useEffect(() => {
    if (isSignedIn && hasResult && !saveError) void openFolder()
  }, [isSignedIn, hasResult, saveError, openFolder])

  // Signed in without any answers in this browser: the last folder is what they look for
  useEffect(() => {
    if (linkedId || !isSignedIn || !wizardStore.isHydrated()) return
    if (!isEmpty || editingSimulationId || hasUnsavedChanges()) return
    const last = localStorage.getItem(LAST_VIEWED_KEY)
    router.replace(last ? buildFolderUrl(last) : "/dashboard")
  }, [linkedId, isSignedIn, isEmpty, editingSimulationId, hasUnsavedChanges, router])

  const taxYear = answers.taxYear ?? 0
  let content: ReactNode
  if (error) {
    content = (
      <p role="alert" className="text-destructive">
        {error}
      </p>
    )
  } else if (saveError) {
    content =
      saveError instanceof SaveConflictError ? (
        <SaveConflict onSolved={openFolder} />
      ) : (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-5">
          <p className="text-destructive">Votre simulation n&apos;est pas encore enregistrée. {saveError.message}</p>
          <Button className="mt-4" onClick={() => void openFolder()}>
            Réessayer
          </Button>
        </div>
      )
  } else if (!linkedId && mapping && mapping.status !== "ready") {
    content = <Unfinished mapping={mapping} />
  } else if (linkedId || isSignedIn || authLoading || !result || !report) {
    content = <Loading text={isSignedIn || linkedId ? "Votre dossier s'ouvre..." : "Calcul en cours..."} />
  } else {
    const { pensionExample } = report
    content = (
      <>
        {/* One line across the page, however many details there are */}
        <p className="text-sm text-muted-foreground">
          <span className="sr-only">Votre situation : </span>
          {describeSituation(answers).join(" · ")}
        </p>
        <div className="grid items-start gap-8 pb-4 lg:grid-cols-2 lg:gap-12">
          <ResultAmount
            answers={answers}
            result={result}
            mapping={mapping}
            completedStepIds={completedStepIds}
            isHero
          />
          <VisitorAdvantages report={report} taxYear={taxYear} />
        </div>
        {/* The same two cards as on the page about insurance, with the same amount */}
        {pensionExample && <PensionPlan example={pensionExample} action="other" isVisitor />}
        <NextStages report={report} taxYear={taxYear} />
        <section className="divide-y divide-border rounded-2xl border border-border bg-card px-6 shadow-sm">
          <Fold
            title="Le calcul de votre impôt"
            aside={<BalanceAmount balance={result.refundOrBalance} />}
            defaultOpen
          >
            <div className="space-y-5 pb-6">
              <TaxPicture result={result} summary={report.summary} />
              <p className="text-sm text-muted-foreground">
                Le détail, étape par étape, est dans votre compte gratuit.
              </p>
            </div>
          </Fold>
          <Fold title="Voir et modifier mes réponses">
            <AnswerList answers={answers} />
          </Fold>
        </section>
        <VisitorDocuments answers={answers} />
        {/* These contracts have to start before the age of 65 */}
        {!pensionExample && answers.status !== "Retraite" && !answers.bothAged66 && (
          <section className="flex flex-col items-start gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-md">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="font-[family-name:var(--font-heading)] font-bold text-card-foreground">
                  Certaines assurances réduisent aussi votre impôt
                </h2>
                <PartnerTag />
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Assurances Maron, partenaire de Magifin, vous présente les produits.
              </p>
            </div>
            <RequestButton product="long_term" isVisitor />
          </section>
        )}
      </>
    )
  }

  const isUnfinished = !!mapping && mapping.status !== "ready"
  return (
    <div className="flex min-h-screen flex-col bg-background">
      {!user && (
        <Header
          isVisitor={!authLoading}
          editUrl={buildResumeUrl(
            getFirstOpenStepId(answers, completedStepIds) ??
              getLastCompletedStepId(completedStepIds, answers) ??
              undefined,
          )}
        />
      )}
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-10 sm:px-6 sm:py-14">
        {content}
        {(error || isUnfinished) && !linkedId && !isEmpty && <EditAnswers answers={answers} />}
        <p className="mx-auto max-w-lg pt-6 text-center text-xs leading-relaxed text-muted-foreground">
          Estimation indicative basée sur vos réponses. Magifin ne remplace pas un conseiller fiscal. Vérifiez toujours
          votre déclaration avant l&apos;envoi.
        </p>
      </main>
    </div>
  )
}
