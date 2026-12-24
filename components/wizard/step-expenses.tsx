"use client"

import { AmountInput } from "@/components/wizard/amount-input"
import { OptionalAmounts } from "@/components/wizard/optional-amounts"
import type { PeopleProps } from "@/components/wizard/person-amounts"
import { StepHeading } from "@/components/wizard/step-heading"
import type { FiscalRuleValues } from "@/lib/wizard/use-fiscal-rules"
import { EXPENSE_FIELDS, OTHER_EXPENSE_FIELDS } from "@/lib/wizard/person-fields"

interface StepExpensesProps {
  donations: number
  onDonationsChange: (value: number) => void
  people: PeopleProps
  rules: FiscalRuleValues | null
}

export function StepExpenses({ donations, onDonationsChange, people, rules }: StepExpensesProps) {
  return (
    <div>
      <StepHeading
        hint="Dernière étape. Ces dépenses sont souvent oubliées et peuvent réduire votre impôt."
        title="Avez-vous eu d'autres dépenses déductibles ?"
        text="Cochez seulement ce qui vous concerne."
      />
      <div className="mt-8 space-y-8">
        <OptionalAmounts groups={[
            { title: "Vos dépenses", fields: EXPENSE_FIELDS },
            { title: "Avantages plus rares", fields: OTHER_EXPENSE_FIELDS },
          ]} {...people} />
        <div>
          <p className="text-sm font-semibold text-foreground">Dons à des associations agréées</p>
          <p className="mb-2 mt-0.5 text-xs text-muted-foreground">
            Code 1394.{" "}
            {rules && `Au moins ${rules.donation_min} € par association, avec une attestation fiscale.`}
          </p>
          <AmountInput
            value={donations || null}
            onChange={(v) => onDonationsChange(v ?? 0)}
            aria-label="Dons à des associations agréées"
          />
        </div>
      </div>
    </div>
  )
}
