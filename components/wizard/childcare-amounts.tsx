"use client"

import { AmountInput } from "@/components/wizard/amount-input"
import { AmountName, useIsMissing } from "@/components/wizard/missing-amounts"
import { InfoTip } from "@/components/wizard/info-tip"
import { formatAmount } from "@/lib/amount"
import { childcare } from "@/lib/wizard/explanations"
import type { FiscalRuleValues } from "@/lib/wizard/use-fiscal-rules"

interface ChildcareAmountsProps {
  cost: number
  days: number
  rules: FiscalRuleValues | null
  onCostChange: (value: number) => void
  onDaysChange: (value: number) => void
}

export function ChildcareAmounts({ cost, days, rules, onCostChange, onDaysChange }: ChildcareAmountsProps) {
  const isMissing = useIsMissing()
  const eligible = rules && Math.min(cost, days * rules.childcare_day_max)
  return (
    <div className="space-y-5">
      {rules && (
        <p className="text-sm text-muted-foreground">
          {`Vous récupérez ${formatAmount(rules.childcare_rate * 100)} % des frais, jusqu'à ${formatAmount(rules.childcare_day_max)} € par jour et par enfant de moins de 14 ans.`}
        </p>
      )}
      <div>
        <div className="mb-1 flex items-center gap-1">
          <label htmlFor="childcare-cost" className="text-sm font-medium text-foreground">
            <AmountName id="childcareCost">Total payé dans l&apos;année, pour tous les enfants</AmountName>
          </label>
          {rules && <InfoTip {...childcare(rules)} />}
        </div>
        <AmountInput
          id="childcare-cost"
          value={cost || null}
          onChange={(value) => onCostChange(value ?? 0)}
          isMissing={isMissing("childcareCost")}
        />
        <p className="mt-2 text-xs text-muted-foreground">
          Crèche, gardienne, garderie de l&apos;école, stages et plaines de vacances. L&apos;organisme vous envoie une
          attestation.
        </p>
      </div>
      <div>
        <label htmlFor="childcare-days" className="mb-2 block text-sm font-medium text-foreground">
          <AmountName id="childcareDays">Nombre total de jours de garde</AmountName>
        </label>
        <AmountInput
          id="childcare-days"
          value={days || null}
          onChange={(value) => onDaysChange(value ?? 0)}
          isMissing={isMissing("childcareDays")}
          unit="jours"
          integer
        />
        <p className="mt-2 text-xs text-muted-foreground">
          Additionnez les jours de chaque enfant. Ils figurent sur vos attestations fiscales.
        </p>
      </div>
      {eligible !== null && eligible > 0 && (
        <p className="text-sm font-semibold text-primary">
          Montant pris en compte : {formatAmount(Math.round(eligible * 100) / 100)} €
        </p>
      )}
    </div>
  )
}
