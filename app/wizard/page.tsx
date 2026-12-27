"use client"

import { useEffect, useMemo, Suspense, useRef } from "react"
import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, Eye, FileCheck2, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { WizardProgress } from "@/components/wizard/wizard-progress"
import { AccountDropdown } from "@/components/account-dropdown"
import { ShowInMenu } from "@/components/dashboard/show-in-menu"
import { AddDocument, type AddDocumentProps } from "@/components/documents/add-document"
import { ImportCard, ImportLink } from "@/components/import/import-card"
import { SaveConflict } from "@/components/results/save-conflict"
import { SaveSimulationDialog } from "@/components/results/save-simulation-dialog"
import { StepTaxYear } from "@/components/wizard/step-tax-year"
import { StepRegion } from "@/components/wizard/step-region"
import { StepActivity } from "@/components/wizard/step-activity"
import { StepStatus } from "@/components/wizard/step-status"
import { StepSituation } from "@/components/wizard/step-situation"
import { StepRevenu } from "@/components/wizard/step-revenu"
import { StepChildren } from "@/components/wizard/step-children"
import { StepChildcare } from "@/components/wizard/step-childcare"
import { StepServices } from "@/components/wizard/step-services"
import { StepPension } from "@/components/wizard/step-pension"
import { StepHousing } from "@/components/wizard/step-housing"
import { StepPropertyUse } from "@/components/wizard/step-property-use"
import { StepExpenses } from "@/components/wizard/step-expenses"
import { StepMunicipality } from "@/components/wizard/step-municipality"
import { StepOtherIncome } from "@/components/wizard/step-other-income"
import { StepOtherProperty } from "@/components/wizard/step-other-property"
import { StepMortgage } from "@/components/wizard/step-mortgage"
import { StepMortgageInsurance } from "@/components/wizard/step-mortgage-insurance"
import {
  useWizard,
  getAvailableSteps,
  getStepIndex,
  getPreviousStepId,
  bothHaveSalary,
  isCouple,
  needsLoanAmount,
  receivedDividends,
  needsOldLoanDetails,
  wizardStore,
} from "@/lib/wizard-store"
import { useAuth } from "@/lib/auth-context"
import { hasIncome, mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { getAvailableTaxYears } from "@/lib/fiscal/tax-year"
import { buildFolderUrl, buildImportUrl, readFolderTab } from "@/lib/resume-url"
import { nextOpenStepId } from "@/lib/wizard/import"
import { peopleOf } from "@/lib/wizard/people"
import { needsDirectorStatus } from "@/lib/wizard/person-fields"
import { useFiscalRules } from "@/lib/wizard/use-fiscal-rules"
import { checkSaved } from "@/lib/save-draft"
import { track } from "@/lib/track"
import { cn } from "@/lib/utils"
import { useKeyboardHeight } from "@/lib/use-keyboard-height"

function WizardContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { state, setAnswer, goToStep, markStepComplete, resetWizard, setCompletedStepIds } = useWizard()
  const { user: authUser, profile, isLoading: authLoading } = useAuth()
  const keyboardHeight = useKeyboardHeight()
  const { answers, completedStepIds, editingSimulationId, returnTab } = state
  // Someone who came to correct one answer goes back to the list they were reading
  const resultsLabel = returnTab === "remplir" ? "Revenir à ma relecture" : "Voir mes résultats"

  const availableSteps = getAvailableSteps(answers)
  // A question can disappear after another answer changes, for example in a saved draft
  const currentStepId = availableSteps.some((step) => step.id === state.currentStepId)
    ? state.currentStepId
    : state.currentStepId === "revenu"
      ? "activity"
      : "taxYear"
  const currentIndex = getStepIndex(currentStepId, answers)
  const totalSteps = availableSteps.length
  const people = peopleOf(answers, setAnswer)
  const rules = useFiscalRules(answers.taxYear)
  const noIncome = hasIncome(answers)
    ? null
    : {
        value: answers.noIncome,
        onChange: (value: boolean) => setAnswer("noIncome", value),
        incomeYear: answers.taxYear && answers.taxYear - 1,
      }

  // Track if we've already processed the resume/reset logic
  const hasProcessedResume = useRef(false)
  const [isReady, setIsReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [changedElsewhere, setChangedElsewhere] = useState(false)

  // Decide once what to open: a new simulation, a saved one, or the draft in this browser
  useEffect(() => {
    if (hasProcessedResume.current) return
    hasProcessedResume.current = true

    const stepId = searchParams.get("step") ?? undefined
    const simulationId = searchParams.get("simulationId")

    const open = async () => {
      if (simulationId) {
        const res = await fetch(`/api/simulations/${simulationId}`)
        const data = await res.json().catch(() => null)
        if (!res.ok || !data?.simulation) {
          setLoadError(data?.error ?? "Cette simulation n'a pas pu être ouverte.")
          return
        }
        const { wizard_answers: saved, tax_year, updated_at } = data.simulation
        wizardStore.editSimulation(
          { id: simulationId, savedAt: updated_at, answers: { ...saved, taxYear: saved.taxYear ?? tax_year } },
          stepId,
          readFolderTab(searchParams.get("retour")),
        )
      } else if (searchParams.get("new") === "true") {
        resetWizard()
        const taxYear = Number(searchParams.get("annee"))
        if (getAvailableTaxYears().includes(taxYear)) setAnswer("taxYear", taxYear)
      } else {
        wizardStore.hydrate()
        if (stepId) {
          const { answers: draft } = wizardStore.getSnapshot()
          setCompletedStepIds(getAvailableSteps(draft).map((step) => step.id))
          goToStep(stepId)
        }
      }
      // A refresh continues this draft instead of starting again
      window.history.replaceState(null, "", "/wizard")
      setIsReady(true)
    }
    open().catch(() => setLoadError("Erreur de connexion. Rechargez la page pour réessayer."))
  }, [searchParams, resetWizard, setAnswer, setCompletedStepIds, goToStep])

  // Coming back to this tab: warn before more is filled in when another tab saved this simulation
  useEffect(() => {
    if (!isReady || !authUser) return
    const check = () => {
      if (document.visibilityState !== "visible") return
      checkSaved()
        .then((saved) => setChangedElsewhere(saved?.changedElsewhere ?? false))
        .catch(() => {}) // Saving checks it again
    }
    window.addEventListener("focus", check)
    document.addEventListener("visibilitychange", check)
    return () => {
      window.removeEventListener("focus", check)
      document.removeEventListener("visibilitychange", check)
    }
  }, [isReady, authUser])

  // Track wizard start
  useEffect(() => {
    if (completedStepIds.length === 0) {
      track("wizard_started")
    }
  }, [completedStepIds.length])

  // Check if required steps are complete for "View Results"
  const canViewResults = useMemo(() => {
    // Minimum required steps to show meaningful results
    const requiredStepIds = ["region", "municipality", "status", "situation", "revenu", "activity"]
    const available = getAvailableSteps(answers).map((step) => step.id)
    return requiredStepIds.every((id) => !available.includes(id) || completedStepIds.includes(id))
  }, [completedStepIds, answers])

  // Get isFullySupported for tracking
  const isFullySupported = useMemo(() => {
    return mapWizardAnswers(answers).status !== "unsupported"
  }, [answers])

  const canProceed = (): boolean => {
    switch (currentStepId) {
      case "taxYear":
        return answers.taxYear !== null
      case "region":
        return answers.region !== null
      case "municipality":
        return answers.municipality !== null
      case "status":
        return answers.status !== null
      case "situation":
        return answers.householdSituation !== null
      case "revenu": // A pension or another income can still follow in the next step
      case "children":
      case "expenses":
        return true // Nothing to fill in is a valid answer
      case "activity":
        return (
          (answers.status !== "Independant" || answers.alsoSalary !== null) &&
          !needsDirectorStatus(answers.you) &&
          !(isCouple(answers) && needsDirectorStatus(answers.partner))
        )
      case "otherIncome":
        return receivedDividends(answers) !== null && (noIncome === null || noIncome.value)
      case "childcare":
        return answers.childcare !== null
      case "services":
        return answers.serviceVouchers !== null
      case "pension":
        return answers.pensionSaving !== null
      case "housing":
        return answers.housingStatus !== null
      case "propertyUse":
        return answers.propertyUse !== null
      case "otherProperty":
        return answers.hasOtherProperty !== null
      case "mortgage":
        return answers.hasMortgagePayments !== null
      case "mortgageInsurance":
        return answers.mortgageInsuranceYesNo !== null
      default:
        return false
    }
  }

  const handleNext = () => {
    markStepComplete(currentStepId)
    const nextStepId = nextOpenStepId(currentStepId, answers)

    if (nextStepId) {
      goToStep(nextStepId)
    } else {
      // Wizard complete
      track("wizard_completed")
      router.push("/results")
    }
  }

  const handleBack = () => {
    const prevStepId = getPreviousStepId(currentStepId, answers)
    if (prevStepId) {
      goToStep(prevStepId)
    }
  }

  const handleStepClick = (stepId: string) => {
    track("wizard_step_clicked", { stepId })
    goToStep(stepId)
  }

  const handleViewResults = () => {
    track("wizard_view_results_clicked", { stepId: currentStepId, isFullySupported })
    router.push("/results")
  }

  const addDocument = (stepId: AddDocumentProps["stepId"]) =>
    answers.taxYear !== null && (
      <AddDocument
        stepId={stepId}
        answers={answers}
        taxYear={answers.taxYear}
        simulationId={editingSimulationId ?? undefined}
      />
    )

  const renderStep = () => {
    switch (currentStepId) {
      case "taxYear":
        return (
          <>
            {editingSimulationId || completedStepIds.length > 0 ? (
              <ImportCard href={buildImportUrl()} isStarted />
            ) : (
              <ImportCard />
            )}
            <StepTaxYear
              value={answers.taxYear}
              onChange={(v) => setAnswer("taxYear", v)}
            />
          </>
        )
      case "region":
        return (
          <StepRegion
            value={answers.region}
            onChange={(v) => setAnswer("region", v)}
          />
        )
      case "municipality":
        return (
          <StepMunicipality
            taxYear={answers.taxYear}
            value={answers.municipality}
            onChange={(v) => setAnswer("municipality", v)}
          />
        )
      case "status":
        return (
          <StepStatus
            value={answers.status}
            onChange={(v) => setAnswer("status", v)}
          />
        )
      case "situation":
        return (
          <StepSituation
            answers={answers}
            onChange={(v) => setAnswer("householdSituation", v)}
            onAnswer={(change) => {
              for (const [key, value] of Object.entries(change)) {
                setAnswer(key as keyof typeof answers, value as never)
              }
            }}
          />
        )
      case "revenu":
        return (
          <StepRevenu
            document={addDocument("revenu")}
            incomeBracket={answers.incomeBracket}
            onIncomeBracketChange={(v) => setAnswer("incomeBracket", v)}
            people={
              bothHaveSalary(answers) ? people : { ...people, partner: null }
            }
            noIncome={noIncome}
            isSelfEmployed={answers.status === "Independant"}
            isCouple={isCouple(answers)}
            alsoSelfEmployed={answers.alsoSelfEmployed}
            onAlsoSelfEmployedChange={(v) => setAnswer("alsoSelfEmployed", v)}
          />
        )
      case "activity":
        return (
          <StepActivity
            document={addDocument("activity")}
            {...people}
            taxYear={answers.taxYear}
            salary={
              answers.status === "Independant"
                ? { value: answers.alsoSalary, onChange: (v) => setAnswer("alsoSalary", v) }
                : null
            }
          />
        )
      case "otherIncome":
        return (
          <StepOtherIncome
            document={addDocument("otherIncome")}
            {...people}
            taxYear={answers.taxYear}
            hasDividends={receivedDividends(answers)}
            onHasDividendsChange={(value) => {
              setAnswer("hasDividends", value)
              if (value === "Non") people.onClear(["dividendTaxWithheld"])
            }}
            noIncome={noIncome}
          />
        )
      case "children":
        return <StepChildren answers={answers} onChange={setAnswer} />
      case "childcare":
        return (
          <StepChildcare
            hasChildcare={answers.childcare}
            childcareCost={answers.childcareCost}
            childcareDays={answers.childcareDays}
            rules={rules}
            onHasChange={(v) => setAnswer("childcare", v)}
            onCostChange={(v) => setAnswer("childcareCost", v)}
            onDaysChange={(v) => setAnswer("childcareDays", v)}
          />
        )
      case "services":
        return (
          <StepServices
            hasServices={answers.serviceVouchers}
            onHasChange={(v) => setAnswer("serviceVouchers", v)}
            people={people}
            rules={rules}
          />
        )
      case "pension":
        return (
          <StepPension
            document={addDocument("pension")}
            hasPension={answers.pensionSaving}
            onHasChange={(v) => setAnswer("pensionSaving", v)}
            people={people}
            rules={rules}
          />
        )
      case "housing":
        return (
          <StepHousing
            value={answers.housingStatus}
            onChange={(v) => setAnswer("housingStatus", v)}
          />
        )
      case "propertyUse":
        return (
          <StepPropertyUse
            value={answers.propertyUse}
            onChange={(v) => setAnswer("propertyUse", v)}
          />
        )
      case "otherProperty":
        return (
          <StepOtherProperty
            value={answers.hasOtherProperty}
            onChange={(v) => setAnswer("hasOtherProperty", v)}
            people={people}
          />
        )
      case "expenses":
        return (
          <StepExpenses
            donations={answers.donations}
            onDonationsChange={(v) => setAnswer("donations", v)}
            people={people}
            rules={rules}
          />
        )
      case "mortgage":
        return (
          <StepMortgage
            hasMortgagePayments={answers.hasMortgagePayments}
            mortgageYear={answers.mortgageYear}
            loanAmount={
              needsLoanAmount(answers)
                ? { value: answers.mortgageAmount, onChange: (v) => setAnswer("mortgageAmount", v) }
                : null
            }
            oldLoan={
              needsOldLoanDetails(answers)
                ? {
                    children: answers.mortgageChildren,
                    onChildrenChange: (v) => setAnswer("mortgageChildren", v),
                    cadastralIncome: answers.ownCadastralIncome,
                    onCadastralIncomeChange: (v) => setAnswer("ownCadastralIncome", v),
                  }
                : null
            }
            borrowers={
              isCouple(answers)
                ? {
                    value: answers.mortgageBorrowers,
                    onChange: (v) => setAnswer("mortgageBorrowers", v),
                  }
                : null
            }
            onYearChange={(v) => setAnswer("mortgageYear", v)}
            mortgageInterest={answers.mortgageInterest}
            mortgageCapital={answers.mortgageCapital}
            onHasChange={(v) => setAnswer("hasMortgagePayments", v)}
            onInterestChange={(v) => setAnswer("mortgageInterest", v)}
            onCapitalChange={(v) => setAnswer("mortgageCapital", v)}
          />
        )
      case "mortgageInsurance":
        return (
          <StepMortgageInsurance
            value={answers.mortgageInsuranceYesNo}
            category={answers.mortgageInsuranceCategory}
            annualPremium={answers.mortgageInsuranceAnnualPremium}
            linkedToLoan={answers.mortgageInsuranceLinkedToLoan}
            onChange={(v) => setAnswer("mortgageInsuranceYesNo", v)}
            onCategoryChange={(v) => setAnswer("mortgageInsuranceCategory", v)}
            onAnnualPremiumChange={(v) => setAnswer("mortgageInsuranceAnnualPremium", v)}
            onLinkedToLoanChange={(v) => setAnswer("mortgageInsuranceLinkedToLoan", v)}
          />
        )
      default:
        return null
    }
  }

  if (!isReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        {loadError ? (
          <>
            <p className="text-sm text-destructive">{loadError}</p>
            <Button variant="outline" asChild>
              <Link href="/dashboard/simulations">Voir mes simulations</Link>
            </Button>
          </>
        ) : (
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        )}
      </div>
    )
  }

  const isFirstStep = currentIndex === 0
  const isLastStep = nextOpenStepId(currentStepId, answers) === null

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <ShowInMenu simulationId={editingSimulationId} />
      {authUser ? (
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 pt-6 sm:px-6 lg:pt-8">
          <Link
            href={editingSimulationId ? buildFolderUrl(editingSimulationId, returnTab ?? undefined) : "/dashboard/simulations"}
            className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            {editingSimulationId ? "Retour à ma déclaration" : "Toutes mes simulations"}
          </Link>
          <div className="flex items-center gap-3">
            {editingSimulationId && (
              <SaveSimulationDialog
                taxYear={answers.taxYear}
                editingSimulationId={editingSimulationId}
                onSaved={() => setChangedElsewhere(false)}
                trigger={
                  <Button variant="outline" size="sm" className="gap-2" aria-label="Sauvegarder">
                    <Save className="h-4 w-4" />
                    <span className="hidden sm:inline">Sauvegarder</span>
                  </Button>
                }
              />
            )}
            {/* On smaller screens the bar at the top of the page has it */}
            <div className="hidden lg:block">
              <AccountDropdown />
            </div>
          </div>
        </div>
      ) : (
        <header className="border-b border-border/50 px-4 py-4 sm:px-6">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
            <Link
              href="/"
              className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="sr-only sm:not-sr-only">Retour</span>
            </Link>
            <Link
              href="/"
              className="font-[family-name:var(--font-heading)] text-lg font-bold tracking-tight text-foreground transition-colors hover:text-primary"
              title="Retour à l'accueil"
            >
              Magifin
            </Link>
            <div className={cn("flex items-center gap-2 sm:gap-3", authLoading && "invisible")}>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/auth/login?redirect=/wizard">Se connecter</Link>
              </Button>
              <Button size="sm" asChild>
                <Link href="/auth/sign-up?redirect=/wizard">Créer un compte</Link>
              </Button>
            </div>
          </div>
        </header>
      )}

      <WizardProgress
        steps={availableSteps}
        currentStepId={currentStepId}
        completedStepIds={completedStepIds}
        onStepClick={handleStepClick}
      />

      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-6 pt-6 pb-10">
        <p className="mb-5 text-center text-sm text-muted-foreground">
          {[
            profile?.first_name && `Bonjour, ${profile.first_name}`,
            `Étape ${currentIndex + 1} sur ${totalSteps}`,
            answers.taxYear !== null &&
              currentStepId !== "taxYear" &&
              `Déclaration ${answers.taxYear}, revenus ${answers.taxYear - 1}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>

        {changedElsewhere && (
          <div className="mb-8">
            <SaveConflict onSolved={() => setChangedElsewhere(false)} />
          </div>
        )}

        {answers.importedSteps.includes(currentStepId) && currentStepId !== "taxYear" && (
          <p className="mb-6 flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/5 px-4 py-3 text-sm text-foreground">
            <FileCheck2 className="h-4 w-4 shrink-0 text-accent" />
            Déjà rempli, avec votre déclaration{answers.importedYear && ` ${answers.importedYear}`} ou vos réponses. Vous pouvez encore changer la réponse.
          </p>
        )}
        <div className="flex-1">
          {currentStepId !== "taxYear" && <ImportLink href={buildImportUrl()} />}
          {renderStep()}
        </div>

        {/* Always in view, also above the keyboard of a phone */}
        <div
          style={{ bottom: keyboardHeight }}
          className="sticky z-10 -mx-6 mt-10 flex items-center justify-between gap-2 border-t border-border/50 bg-background px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          <Button variant="ghost" onClick={handleBack} disabled={isFirstStep} aria-label="Précédent">
            <ArrowLeft className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Précédent</span>
          </Button>
          {!isLastStep && (
            <Button
              variant={canViewResults ? "outline" : "ghost"}
              size="sm"
              onClick={handleViewResults}
              disabled={!canViewResults}
            >
              <Eye className="mr-2 h-4 w-4" />
              {resultsLabel}
            </Button>
          )}
          <Button onClick={handleNext} disabled={!canProceed()}>
            {isLastStep ? resultsLabel : "Suivant"}
          </Button>
        </div>
      </div>
    </div>
  )
}

export default function WizardPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    }>
      <WizardContent />
    </Suspense>
  )
}
