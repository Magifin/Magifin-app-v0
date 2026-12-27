"use client"

import type { ReactNode } from "react"
import { ExternalLink, PiggyBank, ShieldCheck } from "lucide-react"
import { PersonAmount, type PeopleProps } from "@/components/wizard/person-amounts"
import { StepHeading } from "@/components/wizard/step-heading"
import { YesNoChoice } from "@/components/wizard/yes-no-choice"
import { formatAmount } from "@/lib/amount"
import { track } from "@/lib/track"
import type { YesNo } from "@/lib/wizard-store"
import { PENSION_FIELD } from "@/lib/wizard/person-fields"
import type { FiscalRuleValues } from "@/lib/wizard/use-fiscal-rules"

interface StepPensionProps {
  /** A way to fill in the amounts from a document */
  document: ReactNode
  hasPension: YesNo
  onHasChange: (value: YesNo) => void
  people: PeopleProps
  rules: FiscalRuleValues | null
}

const PARTNER_URL =
  "https://www.assurances-maron.be/devis-epargne-pension?utm_source=magifin&utm_medium=wizard&utm_campaign=pension_savings"

export function StepPension({ document, hasPension, onHasChange, people, rules }: StepPensionProps) {
  const ceilings =
    rules &&
    `${rules.pension_low_rate * 100} % jusqu'à ${formatAmount(rules.pension_low_max)} €, ou ${rules.pension_high_rate * 100} % jusqu'à ${formatAmount(rules.pension_high_max)} €`

  return (
    <div>
      <StepHeading
        hint="L'épargne pension est l'une des optimisations fiscales les plus fréquentes en Belgique."
        title="Avez-vous une épargne pension ?"
        text={ceilings ? `Elle réduit votre impôt, par personne : ${ceilings}.` : undefined}
        document={document}
      />
      <YesNoChoice
        value={hasPension}
        onChange={(answer) => {
          onHasChange(answer)
          if (answer === "Non") track("wizard_pension_no_clicked")
        }}
        icon={PiggyBank}
        yes="J'ai une épargne pension"
        no="Pas d'épargne pension"
      />

      {hasPension === "Non" && (
        <div className="mt-6 rounded-xl border border-border/60 bg-muted/30 p-4">
          <div className="mb-2 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-accent" />
            <p className="text-sm font-semibold text-foreground">Astuce Magi</p>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Une épargne pension peut réduire votre impôt. Vous pouvez aussi optimiser vos assurances
            pour aller plus loin.
          </p>
          <a
            href={PARTNER_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("click_insurance_cta", { source: "pension_step" })}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary transition-colors hover:text-primary/80"
          >
            Optimiser mes assurances
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}

      {hasPension === "Oui" && (
        <div className="mt-8">
          <PersonAmount field={PENSION_FIELD} {...people} />
          {rules && (
            <p className="mt-3 text-xs text-muted-foreground">
              Au-delà de {formatAmount(rules.pension_low_max)} €, le taux de{" "}
              {rules.pension_high_rate * 100} % s&apos;applique à tout le montant.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
