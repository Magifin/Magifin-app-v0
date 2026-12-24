"use client"

import { Home } from "lucide-react"
import { PersonAmount, type PeopleProps } from "@/components/wizard/person-amounts"
import { StepHeading } from "@/components/wizard/step-heading"
import { YesNoChoice } from "@/components/wizard/yes-no-choice"
import { formatAmount } from "@/lib/amount"
import type { YesNo } from "@/lib/wizard-store"
import { VOUCHERS_FIELD } from "@/lib/wizard/person-fields"
import type { FiscalRuleValues } from "@/lib/wizard/use-fiscal-rules"

interface StepServicesProps {
  hasServices: YesNo
  onHasChange: (value: YesNo) => void
  people: PeopleProps
  rules: FiscalRuleValues | null
}

export function StepServices({ hasServices, onHasChange, people, rules }: StepServicesProps) {
  return (
    <div>
      <StepHeading
        hint="Les titres-services sont un avantage fiscal très répandu en Belgique, même pour de petits montants."
        title="Utilisez-vous des titres-services ?"
        text={
          rules
            ? `En Wallonie, chaque titre réduit votre impôt de ${formatAmount(rules.vouchers_per_unit)} €, pour maximum ${rules.vouchers_max} titres par personne.`
            : undefined
        }
      />
      <YesNoChoice
        value={hasServices}
        onChange={onHasChange}
        icon={Home}
        yes="J'utilise des titres-services"
        no="Pas de titres-services"
      />
      {hasServices === "Oui" && (
        <div className="mt-8">
          <PersonAmount field={VOUCHERS_FIELD} {...people} />
        </div>
      )}
    </div>
  )
}
