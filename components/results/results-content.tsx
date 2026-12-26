"use client"

import { useCallback, useEffect, useState, type ReactNode } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { ArrowRight, Edit3 } from "lucide-react"
import { AccountDropdown } from "@/components/account-dropdown"
import { AdvantageOverview } from "@/components/results/advantage-overview"
import { EditAnswers } from "@/components/results/edit-answers"
import { PartnerButton } from "@/components/results/partner-button"
import { ResultAmount } from "@/components/results/result-amount"
import { SaveConflict } from "@/components/results/save-conflict"
import { Tag } from "@/components/results/tag"
import { BalanceAmount, KeyNumbers } from "@/components/results/tax-breakdown"
import { AccountButtons, VisitorTeaser } from "@/components/results/visitor-teaser"
import { Button } from "@/components/ui/button"
import { Fold } from "@/components/ui/fold"
import { useAuth } from "@/lib/auth-context"
import type { WizardMapping } from "@/lib/fiscal/belgium/household/from-wizard"
import { LOGIN_URL, SIGN_UP_URL } from "@/lib/offers"
import { buildFolderUrl, buildResumeUrl } from "@/lib/resume-url"
import { SaveConflictError, saveDraft } from "@/lib/save-draft"
import { track } from "@/lib/track"
import { useTaxResult } from "@/lib/use-tax-result"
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
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <Link href="/" className="flex items-center gap-2 transition-opacity hover:opacity-80">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
            M
          </span>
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
        <AccountDropdown />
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
  const isIncomeMissing = mapping.status === "incomplete" && ["revenu", "activity"].includes(mapping.stepId)
  return (
    <section>
      <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold text-balance text-foreground">
        {mapping.status === "unsupported" ? "Bientôt disponible" : "Complétez vos informations"}
      </h1>
      <p className="mt-3 text-muted-foreground">{mapping.message}</p>
      {mapping.status === "incomplete" && (
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild>
            <Link href={buildResumeUrl(mapping.stepId)}>
              {isIncomeMissing ? "Indiquer mes revenus" : "Compléter"}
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
      const { editingSimulationId: id } = wizardStore.getSnapshot()
      router.replace(buildFolderUrl(id && !wizardStore.hasUnsavedChanges() ? id : await saveDraft()))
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
          <p className="text-destructive">Votre simulation n&apos;est pas encore sauvegardée. {saveError.message}</p>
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
    content = (
      <>
        <div className="mb-14 flex flex-col items-center">
          <ResultAmount answers={answers} result={result} mapping={mapping} isHero />
          <Button size="lg" className="mt-8 h-12 px-8 text-base" asChild onClick={() => track("click_create_space")}>
            <Link href={SIGN_UP_URL}>
              Créer mon espace Magifin
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <p className="mt-2 text-xs text-muted-foreground">Gratuit · Sans engagement · 5 minutes</p>
        </div>
        <AdvantageOverview summary={report.summary} />
        <VisitorTeaser summary={report.summary} taxYear={taxYear} />
        <EditAnswers answers={answers} />
        <section className="rounded-2xl border border-border bg-card px-6 shadow-sm">
          <Fold
            title="Voir le calcul de mon impôt"
            aside={<BalanceAmount balance={result.refundOrBalance} />}
          >
            <div className="space-y-5 pb-6">
              <KeyNumbers result={result} summary={report.summary} />
              <p className="text-sm text-muted-foreground">
                Le détail, étape par étape, est dans votre compte gratuit.
              </p>
              <AccountButtons label="Voir le détail" />
            </div>
          </Fold>
        </section>
        <section className="flex flex-col items-start gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-md">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="font-[family-name:var(--font-heading)] font-bold text-card-foreground">
                Certaines assurances réduisent aussi votre impôt
              </h2>
              <Tag tone="partner">Partenaire</Tag>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              L&apos;épargne pension, par exemple. Assurances Maron, partenaire de Magifin, vous présente les produits.
            </p>
          </div>
          <PartnerButton source="first_result" />
        </section>
      </>
    )
  }

  const isUnfinished = !!mapping && mapping.status !== "ready"
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header
        isVisitor={!authLoading && !user}
        editUrl={buildResumeUrl(getLastCompletedStepId(completedStepIds, answers) ?? undefined)}
      />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-6 py-12 sm:py-16">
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
