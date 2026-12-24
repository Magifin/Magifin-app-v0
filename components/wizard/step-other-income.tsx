"use client"

import { OptionalAmounts } from "@/components/wizard/optional-amounts"
import type { PeopleProps } from "@/components/wizard/person-amounts"
import { StepHeading } from "@/components/wizard/step-heading"
import { OTHER_INCOME_GROUPS } from "@/lib/wizard/person-fields"

export function StepOtherIncome(people: PeopleProps) {
  return (
    <div>
      <StepHeading
        hint="Ces montants se trouvent sur vos fiches fiscales, à côté des mêmes codes. Pour beaucoup de salariés, il n'y a rien à cocher ici."
        title="Avez-vous reçu autre chose que votre salaire ?"
        text="Cochez seulement ce qui vous concerne, puis indiquez le montant."
      />
      <div className="mt-8">
        <OptionalAmounts groups={OTHER_INCOME_GROUPS} {...people} />
      </div>
    </div>
  )
}
