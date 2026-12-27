"use client"

import type { ReactNode } from "react"
import { DividendAmount } from "@/components/wizard/dividend-amount"
import { OptionalAmounts } from "@/components/wizard/optional-amounts"
import { NoIncome, type NoIncomeProps } from "@/components/wizard/no-income"
import type { PeopleProps } from "@/components/wizard/person-amounts"
import { StepHeading } from "@/components/wizard/step-heading"
import { cn } from "@/lib/utils"
import type { YesNo } from "@/lib/wizard-store"
import { otherIncomeGroups } from "@/lib/wizard/person-fields"

interface StepOtherIncomeProps extends PeopleProps {
  /** A way to fill in the amounts from a document */
  document: ReactNode
  taxYear: number | null
  hasDividends: YesNo
  onHasDividendsChange: (value: "Oui" | "Non") => void
  /** Null as soon as an income is filled in */
  noIncome: NoIncomeProps | null
}

export function StepOtherIncome({ document,
  taxYear,
  hasDividends,
  onHasDividendsChange,
  noIncome,
  ...people
}: StepOtherIncomeProps) {
  return (
    <div>
      <StepHeading
        hint="Ces montants se trouvent sur vos fiches fiscales. Pour beaucoup de salariés, il n'y a rien à cocher ici."
        title="Avez-vous reçu d'autres revenus ?"
        text="Répondez à la question, puis cochez seulement ce qui vous concerne."
        document={document}
      />
      <fieldset className="mt-8 rounded-xl border border-border bg-card p-4">
        <legend className="sr-only">Dividendes d&apos;actions</legend>
        <p className="font-semibold text-foreground">
          Avez-vous reçu des dividendes d&apos;actions{taxYear ? ` en ${taxYear - 1}` : ""} ?
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Une partie de l&apos;impôt retenu par votre banque peut vous être rendue.
        </p>
        <div className="mt-3 flex gap-2">
          {(["Oui", "Non"] as const).map((answer) => (
            <button
              key={answer}
              type="button"
              aria-pressed={hasDividends === answer}
              onClick={() => onHasDividendsChange(answer)}
              className={cn(
                "min-h-11 rounded-lg border px-6 text-sm font-semibold transition-colors",
                hasDividends === answer
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary/30",
              )}
            >
              {answer}
            </button>
          ))}
        </div>
        {hasDividends === "Oui" && (
          <div className="mt-5">
            <DividendAmount {...people} />
          </div>
        )}
      </fieldset>
      <div className="mt-8">
        <OptionalAmounts groups={otherIncomeGroups(taxYear)} {...people} />
      </div>
      {noIncome && (
        <div className="mt-8 space-y-3">
          <p className="text-sm text-foreground">
            Vous n&apos;avez pas encore indiqué de revenu. Ajoutez un montant ci-dessus ou à une étape précédente, ou
            cochez cette case pour continuer :
          </p>
          <NoIncome {...noIncome} />
        </div>
      )}
    </div>
  )
}
