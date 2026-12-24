"use client"

import { useEffect, useMemo, Suspense, useRef } from "react"
import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, Eye, LayoutDashboard, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { WizardProgress } from "@/components/wizard/wizard-progress"
import { AccountDropdown } from "@/components/account-dropdown"
import { SaveSimulationDialog } from "@/components/results/save-simulation-dialog"
import { StepTaxYear } from "@/components/wizard/step-tax-year"
import { StepRegion } from "@/components/wizard/step-region"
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
  getNextStepId,
  getPreviousStepId,
  isCouple,
  resolveWizardMode,
} from "@/lib/wizard-store"
import { getDefaultTaxYear } from "@/lib/fiscal/tax-year"
import { useUser } from "@/lib/user-store"
import { useAuth } from "@/lib/auth-context"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { peopleOf } from "@/lib/wizard/people"
import { useFiscalRules } from "@/lib/wizard/use-fiscal-rules"
import { track } from "@/lib/track"

function WizardContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { state, setAnswer, goToStep, markStepComplete, loadAnswers, resetWizard, setEditingSimulationId, setWizardMode, markAsSaved, setCompletedStepIds } = useWizard()
  const { user } = useUser()
  const { user: authUser, isLoading: authLoading } = useAuth()
  const { answers, currentStepId, completedStepIds, editingSimulationId } = state

  const availableSteps = getAvailableSteps(answers)
  const currentIndex = getStepIndex(currentStepId, answers)
  const totalSteps = availableSteps.length
  const people = peopleOf(answers, setAnswer)
  const rules = useFiscalRules(answers.taxYear)

  // Track if we've already processed the resume/reset logic
  const hasProcessedResume = useRef(false)

  // Handle resume or reset on mount
  useEffect(() => {
    if (hasProcessedResume.current) return

    hasProcessedResume.current = true

    const resume = searchParams.get("resume")
    const simulationId = searchParams.get("simulationId")
    const hasDraft =
      typeof window !== "undefined" &&
      !!localStorage.getItem("magifin_wizard_v1")

    const mode = resolveWizardMode({ searchParams, simulationId, hasDraft })
    setWizardMode(mode)

    if (resume) {
      try {
        const decoded = JSON.parse(atob(resume))

        // FIX: set editingSimulationId BEFORE loadAnswers so the store reads
        // the correct value when computing completedStepIds
        if (mode === "edit") {
          setEditingSimulationId(simulationId!)
        }

        // Support both old format (just answers) and new format (full state)
        if (decoded.answers) {
          loadAnswers(decoded.answers)
        } else {
          loadAnswers(decoded)
        }

        // Restore currentStepId if provided in new format
        if (decoded.currentStepId && decoded.currentStepId !== "taxYear") {
          goToStep(decoded.currentStepId)
        }

        // Restore completed step IDs if provided
        if (decoded.completedStepIds) {
          setCompletedStepIds(decoded.completedStepIds)
        }

        // Backward-compat: old saved simulations without taxYear get a default
        const answersToCheck = decoded.answers || decoded
        if (answersToCheck.taxYear === undefined || answersToCheck.taxYear === null) {
          setAnswer("taxYear", getDefaultTaxYear())
        }

        // Mark as saved so we don't show unsaved banner for a freshly loaded simulation
        if (mode === "edit") {
          markAsSaved()
        }

        window.history.replaceState(null, '', '/wizard')
      } catch (err) {
        console.error("[wizard] resume decode failed", err)
        resetWizard()
      }
    } else {
      if (mode === "new") {
        resetWizard()
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- goToStep/markAsSaved omitted: effect is one-time (hasProcessedResume guard)
  }, [searchParams, loadAnswers, resetWizard, setEditingSimulationId, setWizardMode, setAnswer])

  // Track wizard start
  useEffect(() => {
    if (completedStepIds.length === 0) {
      track("wizard_started")
    }
  }, [completedStepIds.length])

  // Check if required steps are complete for "View Results"
  const canViewResults = useMemo(() => {
    // Minimum required steps to show meaningful results
    const requiredStepIds = ["region", "municipality", "status", "situation", "revenu"]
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
      case "revenu":
      case "otherIncome":
      case "children":
      case "expenses":
        return true // Nothing to fill in is a valid answer. The results page asks for income when there is none.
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
    const nextStepId = getNextStepId(currentStepId, answers)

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

  const renderStep = () => {
    switch (currentStepId) {
      case "taxYear":
        return (
          <StepTaxYear
            value={answers.taxYear}
            onChange={(v) => setAnswer("taxYear", v)}
          />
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
            incomeBracket={answers.incomeBracket}
            onIncomeBracketChange={(v) => setAnswer("incomeBracket", v)}
            people={
              answers.householdSituation === "CoupleDeuxRevenus" ? people : { ...people, partner: null }
            }
          />
        )
      case "otherIncome":
        return <StepOtherIncome {...people} />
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

  const isFirstStep = currentIndex === 0
  const isLastStep = currentIndex === totalSteps - 1

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border/50 px-6 py-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour
          </Link>
          
          {/* Logo - clickable with auth-aware navigation */}
          <Link
            href={authUser ? "/dashboard" : "/"}
            className="flex items-center gap-2 text-sm text-foreground transition-colors hover:text-primary"
            title={authUser ? "Aller au tableau de bord" : "Retour à l'accueil"}
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary">
              <span className="text-xs font-bold text-primary-foreground">M</span>
            </div>
            <span className="font-[family-name:var(--font-heading)] text-lg font-bold tracking-tight">
              Magifin
            </span>
          </Link>
          
          {/* Right side: Dashboard link when authenticated + Save button in edit mode */}
          <div className="flex items-center gap-3">
            {/* Save button - reuses the same SaveSimulationDialog as results page */}
            {editingSimulationId && authUser && !authLoading && (
              <SaveSimulationDialog
                wizardAnswers={answers}
                editingSimulationId={editingSimulationId}
                onSaved={markAsSaved}
                trigger={
                  <Button variant="outline" size="sm" className="gap-2">
                    <Save className="h-4 w-4" />
                    <span className="hidden sm:inline">Sauvegarder</span>
                  </Button>
                }
              />
            )}

            {/* Unauthenticated CTAs */}
            {!authUser && authLoading === false && (
              <div className="flex items-center gap-2 sm:gap-3">
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/auth/login?redirect=/wizard">
                    Se connecter
                  </Link>
                </Button>
                <Button size="sm" asChild>
                  <Link href="/auth/sign-up?redirect=/wizard">
                    Créer un compte
                  </Link>
                </Button>
              </div>
            )}

            {/* Authenticated CTAs */}
            {authUser && !authLoading && (
              <>
                <Link
                  href="/dashboard"
                  className="flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
                  title="Aller au tableau de bord"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Tableau de bord</span>
                </Link>
                <AccountDropdown />
              </>
            )}
          </div>
        </div>
      </header>

      <WizardProgress
        steps={availableSteps}
        currentStepId={currentStepId}
        completedStepIds={completedStepIds}
        onStepClick={handleStepClick}
      />

      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-6 py-10">
        {/* Step indicator with optional greeting */}
        <div className="mb-6 text-center">
          {user?.firstName && (
            <p className="mb-1 text-sm text-muted-foreground">
              Bonjour, {user.firstName}
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            {"Étape"} {currentIndex + 1} {"sur"} {totalSteps}
          </p>
          {answers.taxYear !== null && currentStepId !== "taxYear" && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-0.5 text-xs text-muted-foreground">
              {"Déclaration"} {answers.taxYear} {"· revenus"} {answers.taxYear - 1}
            </p>
          )}
        </div>

        <div className="flex-1">{renderStep()}</div>

        <div className="mt-10 flex flex-col gap-3 border-t border-border/50 pt-6">
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              onClick={handleBack}
              disabled={isFirstStep}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              {"Précédent"}
            </Button>
            <Button onClick={handleNext} disabled={!canProceed()}>
              {isLastStep ? "Voir les résultats" : "Suivant"}
            </Button>
          </div>

          {/* Persistent "Voir mes résultats" CTA */}
          {!isLastStep && (
            <div className="flex justify-center">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleViewResults}
                disabled={!canViewResults}
                className="text-muted-foreground hover:text-foreground"
              >
                <Eye className="mr-2 h-4 w-4" />
                {"Voir mes résultats"}
              </Button>
            </div>
          )}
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
