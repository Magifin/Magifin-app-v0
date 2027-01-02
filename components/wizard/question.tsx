"use client"

import { AddDocument, type AddDocumentProps } from "@/components/documents/add-document"
import { StepTaxYear } from "@/components/wizard/step-tax-year"
import { StepRegion } from "@/components/wizard/step-region"
import { StepActivity, type TickedKinds } from "@/components/wizard/step-activity"
import { StepStatus } from "@/components/wizard/step-status"
import { StepSituation } from "@/components/wizard/step-situation"
import { StepRevenu } from "@/components/wizard/step-revenu"
import { StepChildren } from "@/components/wizard/step-children"
import { StepHousing } from "@/components/wizard/step-housing"
import { StepPropertyUse } from "@/components/wizard/step-property-use"
import { StepMunicipality } from "@/components/wizard/step-municipality"
import { StepOtherProperty } from "@/components/wizard/step-other-property"
import { StepMortgage } from "@/components/wizard/step-mortgage"
import { StepMortgageInsurance } from "@/components/wizard/step-mortgage-insurance"
import { hasIncome } from "@/lib/fiscal/belgium/household/from-wizard"
import {
  bothHaveSalary,
  isCouple,
  needsLoanAmount,
  needsOldLoanDetails,
  useWizard,
} from "@/lib/wizard-store"
import { casesFor, getMainTopic, isInterestIncluded, isOtherHomeLoan, loanInsuranceEffect, needsLoanYear } from "@/lib/wizard/answers"
import { OTHER_LOAN_INTEREST_UNTIL } from "@/lib/wizard/person-fields"
import { peopleOf } from "@/lib/wizard/people"

/** One question of the questionnaire, connected to the answers. The ones with cards to choose from: see TopicPage. */
export function Question({
  stepId,
  ticked,
  onNoSalary,
  onOpenLifeInsurance,
}: {
  stepId: string
  ticked: TickedKinds
  /** See StepRevenu */
  onNoSalary: (() => void) | null
  onOpenLifeInsurance: () => void
}) {
  const { state, setAnswer } = useWizard()
  const { answers, completedStepIds, editingSimulationId } = state
  const people = peopleOf(answers, setAnswer)
  const noIncome = hasIncome(answers)
    ? null
    : {
        value: answers.noIncome,
        onChange: (value: boolean) => setAnswer("noIncome", value),
        incomeYear: answers.taxYear && answers.taxYear - 1,
      }
  const addDocument = (id: AddDocumentProps["stepId"]) =>
    answers.taxYear !== null && (
      <AddDocument
        stepId={id}
        answers={answers}
        taxYear={answers.taxYear}
        simulationId={editingSimulationId ?? undefined}
      />
    )

  switch (stepId) {
    case "taxYear":
      return (
        <StepTaxYear answers={answers} completedStepIds={completedStepIds} isSaved={editingSimulationId !== null} />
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
          suggested={answers.documentMunicipalities}
          onChange={(v) => {
            setAnswer("municipality", v)
            setAnswer("documentMunicipalities", [])
          }}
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
          // The certificate of a benefit was asked on the page before
          document={getMainTopic(answers) !== "allowances" && addDocument("revenu")}
          incomeBracket={answers.incomeBracket}
          onIncomeBracketChange={(v) => setAnswer("incomeBracket", v)}
          people={
            bothHaveSalary(answers) ? people : { ...people, partner: null }
          }
          noIncome={noIncome}
          isSelfEmployed={answers.status === "Independant"}
          mainTopic={getMainTopic(answers)}
          isCouple={isCouple(answers)}
          alsoSelfEmployed={answers.alsoSelfEmployed}
          onAlsoSelfEmployedChange={(v) => setAnswer("alsoSelfEmployed", v)}
          onNoSalary={onNoSalary}
        />
      )
    case "activity":
      return (
        <StepActivity
          document={addDocument("activity")}
          ticked={ticked}
          {...people}
          taxYear={answers.taxYear}
          cases={{
            options: casesFor(answers),
            value: answers.uncoveredCases,
            onChange: (v) => setAnswer("uncoveredCases", v),
          }}
          salary={
            answers.status === "Independant"
              ? { value: answers.alsoSalary, onChange: (v) => setAnswer("alsoSalary", v) }
              : null
          }
        />
      )
    case "children":
      return <StepChildren answers={answers} onChange={setAnswer} />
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
          taxYear={answers.taxYear}
          hasLoanQuestion={isOtherHomeLoan(answers)}
          onChange={(v) => setAnswer("hasOtherProperty", v)}
          people={people}
        />
      )
    case "mortgage":
      return (
        <StepMortgage
          hasMortgagePayments={answers.hasMortgagePayments}
          mortgageYear={answers.mortgageYear}
          needsYear={needsLoanYear(answers)}
          hasInterest={!isOtherHomeLoan(answers) || (answers.taxYear ?? 0) <= OTHER_LOAN_INTEREST_UNTIL}
          isInterestIncluded={isInterestIncluded(answers)}
          taxYear={answers.taxYear}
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
          effect={loanInsuranceEffect(answers)}
          taxYear={answers.taxYear}
          hasHousingCheque={!isOtherHomeLoan(answers) && (answers.mortgageYear ?? 0) >= 2016 && (answers.mortgageYear ?? 0) <= 2024}
          onOpenExpenses={onOpenLifeInsurance}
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
