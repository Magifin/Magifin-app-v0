"use client"

import { Baby } from "lucide-react"
import { AmountInput } from "@/components/wizard/amount-input"
import { AmountName, useIsMissing } from "@/components/wizard/missing-amounts"
import { StepHeading } from "@/components/wizard/step-heading"
import { YesNoChoice } from "@/components/wizard/yes-no-choice"
import { formatAmount } from "@/lib/amount"
import type { YesNo } from "@/lib/wizard-store"
import type { FiscalRuleValues } from "@/lib/wizard/use-fiscal-rules"

interface StepChildcareProps {
  hasChildcare: YesNo
  childcareCost: number
  childcareDays: number
  rules: FiscalRuleValues | null
  onHasChange: (value: YesNo) => void
  onCostChange: (value: number) => void
  onDaysChange: (value: number) => void
}

export function StepChildcare({
  hasChildcare,
  childcareCost,
  childcareDays,
  rules,
  onHasChange,
  onCostChange,
  onDaysChange,
}: StepChildcareProps) {
  const isMissing = useIsMissing()
  const eligible = rules && Math.min(childcareCost, childcareDays * rules.childcare_day_max)

  return (
    <div>
      <StepHeading
        hint="Les frais de garde sont souvent oubliés dans la déclaration. Ils peuvent pourtant réduire votre impôt."
        title="Avez-vous payé pour faire garder vos enfants ?"
        text={
          rules
            ? `Vous récupérez ${formatAmount(rules.childcare_rate * 100)} % des frais, jusqu'à ${formatAmount(rules.childcare_day_max)} € par jour et par enfant de moins de 14 ans.`
            : undefined
        }
      />
      <YesNoChoice
        value={hasChildcare}
        onChange={(answer) => {
          onHasChange(answer)
          if (answer === "Non") {
            onCostChange(0)
            onDaysChange(0)
          }
        }}
        icon={Baby}
        yes="J'ai payé des frais de garde"
        no="Je n'ai rien payé"
      />

      {hasChildcare === "Oui" && (
        <div className="mt-8 space-y-6">
          <div>
            <label htmlFor="childcare-cost" className="mb-2 block text-sm font-medium text-foreground">
              <AmountName id="childcareCost">Total payé dans l&apos;année, pour tous les enfants</AmountName>
            </label>
            <AmountInput
              id="childcare-cost"
              value={childcareCost || null}
              onChange={(v) => onCostChange(v ?? 0)}
              isMissing={isMissing("childcareCost")}
            />
            <p className="mt-2 text-xs text-muted-foreground">
              Crèche, gardienne, garderie de l&apos;école, stages et plaines de vacances. L&apos;organisme vous envoie une attestation.
            </p>
          </div>
          <div>
            <label htmlFor="childcare-days" className="mb-2 block text-sm font-medium text-foreground">
              <AmountName id="childcareDays">Nombre total de jours de garde</AmountName>
            </label>
            <AmountInput
              id="childcare-days"
              value={childcareDays || null}
              onChange={(v) => onDaysChange(v ?? 0)}
              isMissing={isMissing("childcareDays")}
              unit="jours"
              integer
            />
            <p className="mt-2 text-xs text-muted-foreground">
              Additionnez les jours de chaque enfant. Ils figurent sur vos attestations fiscales.
            </p>
          </div>
          {eligible !== null && eligible > 0 && (
            <p className="rounded-lg border border-accent/20 bg-accent/5 p-4 text-sm text-foreground">
              Montant pris en compte : {formatAmount(Math.round(eligible * 100) / 100)} €
            </p>
          )}
        </div>
      )}
    </div>
  )
}
