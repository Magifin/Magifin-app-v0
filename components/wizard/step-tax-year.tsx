"use client"

import { ChoicePills } from "@/components/wizard/choice-cards"
import { StepHeading } from "@/components/wizard/step-heading"
import { getAvailableTaxYears } from "@/lib/fiscal/tax-year"

interface StepTaxYearProps {
  value: number | null
  onChange: (value: number) => void
}

export function StepTaxYear({ value, onChange }: StepTaxYearProps) {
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
        value={value}
        onChange={onChange}
      />
    </div>
  )
}
