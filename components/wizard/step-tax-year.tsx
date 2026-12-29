"use client"

import { useState } from "react"
import { ChoicePills } from "@/components/wizard/choice-cards"
import { StepHeading } from "@/components/wizard/step-heading"
import { YearChangeDialog } from "@/components/wizard/year-change-dialog"
import { getAvailableTaxYears } from "@/lib/fiscal/tax-year"
import { wizardStore, type WizardAnswers } from "@/lib/wizard-store"
import { amountsYear } from "@/lib/wizard/year-change"

interface StepTaxYearProps {
  answers: WizardAnswers
  completedStepIds: string[]
  isSaved: boolean
}

export function StepTaxYear({ answers, completedStepIds, isSaved }: StepTaxYearProps) {
  /** The year that was clicked, while the person decides what happens to the amounts */
  const [asked, setAsked] = useState<number | null>(null)
  const { taxYear } = answers
  const incomeYear = amountsYear(answers, completedStepIds)

  const choose = (year: number) => {
    if (year === taxYear) return
    if (incomeYear !== null && incomeYear !== year - 1) setAsked(year)
    else wizardStore.changeYear(year, true)
  }
  const change = (keep: boolean) => {
    if (asked) wizardStore.changeYear(asked, keep)
    setAsked(null)
  }

  return (
    <div>
      <StepHeading
        hint="En Belgique, l'impôt est calculé sur les revenus de l'année précédente. La déclaration 2027 concerne les revenus de 2026."
        title="Pour quelle déclaration fiscale&nbsp;?"
      />
      <ChoicePills
        options={getAvailableTaxYears().map((year) => ({
          value: year,
          label: `Déclaration ${year}`,
          description: `Revenus de ${year - 1}`,
        }))}
        value={taxYear}
        onChange={choose}
      />
      {asked && taxYear && incomeYear && (
        <YearChangeDialog
          from={taxYear}
          to={asked}
          incomeYear={incomeYear}
          isSaved={isSaved}
          onKeep={() => change(true)}
          onEmpty={() => change(false)}
          onCancel={() => setAsked(null)}
        />
      )}
    </div>
  )
}
