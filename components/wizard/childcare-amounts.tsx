"use client"

import { AmountInput } from "@/components/wizard/amount-input"
import { AmountName, useIsMissing } from "@/components/wizard/missing-amounts"
import { InfoTip } from "@/components/wizard/info-tip"
import { formatAmount } from "@/lib/amount"
import { cn } from "@/lib/utils"
import { childcare } from "@/lib/wizard/explanations"
import type { FiscalRuleValues } from "@/lib/wizard/use-fiscal-rules"

/** Where "Suivant" stops while this is not answered */
export const CHILDCARE_CHILD_ID = "childcare-child"

interface ChildcareAmountsProps {
  cost: number
  days: number
  rules: FiscalRuleValues | null
  onCostChange: (value: number) => void
  onDaysChange: (value: number) => void
  /** Children under 3. 0 when there is nothing to ask about them */
  underThree: number
  /** How many of them are in these costs. Null: not answered */
  inChildcare: number | null
  onInChildcareChange: (value: number) => void
}

export function ChildcareAmounts({
  cost,
  days,
  rules,
  onCostChange,
  onDaysChange,
  underThree,
  inChildcare,
  onInChildcareChange,
}: ChildcareAmountsProps) {
  const isMissing = useIsMissing()
  const eligible = rules && Math.min(cost, days * rules.childcare_day_max)
  return (
    <div className="space-y-5">
      {rules && (
        <p className="text-sm text-muted-foreground">
          {`Vous récupérez ${formatAmount(rules.childcare_rate * 100)} % des frais, jusqu'à ${formatAmount(rules.childcare_day_max)} € par jour et par enfant de moins de 14 ans.`}
        </p>
      )}
      {underThree > 0 && (
        <div id={CHILDCARE_CHILD_ID} role="group" aria-labelledby="childcare-under-three">
          <p id="childcare-under-three" className="text-sm font-medium text-foreground">
            <AmountName id="childcareUnderThree">
              {underThree === 1
                ? "Votre enfant de moins de 3\u00A0ans est-il compris dans ces frais\u00A0?"
                : `Combien de vos ${underThree} enfants de moins de 3\u00A0ans sont compris dans ces frais\u00A0?`}
            </AmountName>
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(underThree === 1 ? [1, 0] : Array.from({ length: underThree + 1 }, (_, count) => count)).map((count) => (
              <button
                key={count}
                type="button"
                aria-pressed={inChildcare === count}
                onClick={() => onInChildcareChange(count)}
                className={cn(
                  "min-h-11 rounded-lg border px-6 text-sm font-semibold transition-colors",
                  inChildcare === count
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:border-primary/40",
                )}
              >
                {underThree === 1 ? (count ? "Oui" : "Non") : count || "Aucun"}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Pour un même enfant, la loi donne un seul avantage : «&nbsp;moins de 3&nbsp;ans&nbsp;» ou frais de garde.
          </p>
        </div>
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
