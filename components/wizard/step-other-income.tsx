"use client"

import { OptionalAmounts } from "@/components/wizard/optional-amounts"
import { NoIncome, type NoIncomeProps } from "@/components/wizard/no-income"
import type { PeopleProps } from "@/components/wizard/person-amounts"
import { StepHeading } from "@/components/wizard/step-heading"
import { otherIncomeGroups } from "@/lib/wizard/person-fields"

interface StepOtherIncomeProps extends PeopleProps {
  taxYear: number | null
  /** Null as soon as an income is filled in */
  noIncome: NoIncomeProps | null
}

export function StepOtherIncome({ taxYear, noIncome, ...people }: StepOtherIncomeProps) {
  return (
    <div>
      <StepHeading
        hint="Ces montants se trouvent sur vos fiches fiscales. Pour beaucoup de salariés, il n'y a rien à cocher ici."
        title="Avez-vous reçu autre chose que votre salaire ?"
        text="Cochez seulement ce qui vous concerne, puis indiquez le montant."
      />
      <div className="mt-8">
        <OptionalAmounts groups={otherIncomeGroups(taxYear)} {...people} />
      </div>
      {noIncome && (
        <div className="mt-8 space-y-3">
          <p className="text-sm text-foreground">
            Vous n&apos;avez pas encore indiqué de salaire, de pension ou d&apos;allocation. Ajoutez un montant
            ci-dessus ou à l&apos;étape « Salaire », ou cochez cette case pour continuer :
          </p>
          <NoIncome {...noIncome} />
        </div>
      )}
    </div>
  )
}
