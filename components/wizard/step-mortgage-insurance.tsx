"use client"

import { cn } from "@/lib/utils"
import { ShieldCheck, Check } from "lucide-react"
import { StepHeading } from "@/components/wizard/step-heading"
import { YesNoChoice } from "@/components/wizard/yes-no-choice"
import { Label } from "@/components/ui/label"
import { AmountInput } from "@/components/wizard/amount-input"
import { AmountName, useIsMissing } from "@/components/wizard/missing-amounts"
import { Checkbox } from "@/components/ui/checkbox"
import type { LoanInsuranceEffect } from "@/lib/wizard/answers"
import type { YesNo, MortgageInsuranceCategory } from "@/lib/wizard-store"
import { track } from "@/lib/track"

interface StepMortgageInsuranceProps {
  value: YesNo
  category: MortgageInsuranceCategory
  annualPremium: number | null
  linkedToLoan: boolean | null
  /** The premium is only asked when it changes the result */
  effect: LoanInsuranceEffect
  taxYear: number | null
  /** Loan from 2016 to 2024 */
  hasHousingCheque: boolean
  /** To the life insurance that has nothing to do with the loan */
  onOpenExpenses: () => void
  onChange: (value: YesNo) => void
  onCategoryChange: (value: MortgageInsuranceCategory) => void
  onAnnualPremiumChange: (value: number | null) => void
  onLinkedToLoanChange: (value: boolean | null) => void
}

export function StepMortgageInsurance({
  value,
  category,
  annualPremium,
  linkedToLoan,
  effect,
  taxYear,
  hasHousingCheque,
  onOpenExpenses,
  onChange,
  onCategoryChange,
  onAnnualPremiumChange,
  onLinkedToLoanChange,
}: StepMortgageInsuranceProps) {
  const isMissing = useIsMissing()
  const paidIn = taxYear ? `en ${taxYear - 1}` : "dans l'année"
  const handleChange = (newValue: YesNo) => {
    onChange(newValue)
    if (newValue === "Non") {
      track("wizard_mortgage_insurance_no_clicked")
      // Clear the details when switching to No
      onCategoryChange(null)
      onAnnualPremiumChange(null)
      onLinkedToLoanChange(null)
    }
  }

  return (
    <div>
      <StepHeading
        hintTitle="Quelles assurances comptent"
        hint="L'assurance solde restant dû rembourse votre prêt si vous décédez."
        hintPoints={[
          "Elle partage un seul maximum avec votre prêt. Si vos remboursements l'atteignent déjà, elle n'ajoute rien.",
          "Sinon, elle compte aussi, jusqu'à ce maximum.",
          "Une assurance-vie qui ne sert pas à ce prêt peut donner une autre réduction. Elle se remplit dans «\u00A0Dépenses\u00A0».",
          "Une assurance incendie ou une protection juridique ne baisse pas l'impôt.",
        ]}
        title="Avez-vous souscrit une assurance à l'occasion de votre crédit logement&nbsp;?"
        text="Exemples : solde restant dû (assurance vie), incendie habitation, protection juridique…"
      />
      <YesNoChoice
        value={value}
        onChange={handleChange}
        icon={ShieldCheck}
        yes="J'ai une assurance liée au crédit"
        no="Pas d'assurance liée au crédit"
      />

      {/* YES: Show qualification question first */}
      {value === "Oui" && (
        <div className="mt-6 rounded-xl border border-border/60 bg-card p-5">
          <p className="mb-4 text-sm font-medium text-foreground">
            {"Est-ce une assurance solde restant dû (assurance vie liée au crédit)\u00A0?"}
          </p>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              onClick={() => onCategoryChange("solde_restant_du")}
              className={cn(
                "flex flex-1 items-center gap-3 rounded-lg border px-4 py-3 transition-all",
                category === "solde_restant_du"
                  ? "border-primary bg-primary/10"
                  : "border-border hover:border-primary/30"
              )}
            >
              <div
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                  category === "solde_restant_du"
                    ? "border-primary bg-primary"
                    : "border-muted-foreground"
                )}
              >
                {category === "solde_restant_du" && (
                  <Check className="h-3 w-3 text-primary-foreground" />
                )}
              </div>
              <span className={cn(
                "text-sm font-medium",
                category === "solde_restant_du" ? "text-primary" : "text-foreground"
              )}>
                {"Oui — Solde restant dû"}
              </span>
            </button>

            <button
              onClick={() => onCategoryChange("other")}
              className={cn(
                "flex flex-1 items-center gap-3 rounded-lg border px-4 py-3 transition-all",
                category === "other"
                  ? "border-primary bg-primary/10"
                  : "border-border hover:border-primary/30"
              )}
            >
              <div
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                  category === "other"
                    ? "border-primary bg-primary"
                    : "border-muted-foreground"
                )}
              >
                {category === "other" && (
                  <Check className="h-3 w-3 text-primary-foreground" />
                )}
              </div>
              <span className={cn(
                "text-sm font-medium",
                category === "other" ? "text-primary" : "text-foreground"
              )}>
                {"Non — autre assurance logement"}
              </span>
            </button>
          </div>

          {/* Solde restant dû: Show inline inputs */}
          {category === "solde_restant_du" && effect !== "counts" && (
            <p className="mt-5 text-sm text-foreground">
              {effect === "alreadyMax"
                ? `Pas de montant à indiquer. Votre prêt et cette assurance partagent un seul maximum${hasHousingCheque ? " (au plus 1\u00A0520\u00A0€ par personne, et 125\u00A0€ par enfant)" : ""}, et vos remboursements suffisent déjà pour l'atteindre. Même payée ${paidIn}, l'assurance ne change pas votre résultat.`
                : "Pas de montant à indiquer. Votre prêt est trop récent pour donner un avantage fiscal, et son assurance aussi."}
            </p>
          )}
          {category === "solde_restant_du" && effect === "counts" && (
            <div className="mt-5 flex flex-col gap-4 rounded-lg border border-border/40 bg-muted/30 p-4">
              <div>
                <Label
                  htmlFor="annualPremium"
                  className="mb-2 block text-sm font-medium text-foreground"
                >
                  <AmountName id="mortgageInsuranceAnnualPremium">Montant payé {paidIn}</AmountName>
                </Label>
                <AmountInput
                  id="annualPremium"
                  value={annualPremium}
                  onChange={(v) => onAnnualPremiumChange(v ?? null)}
                  isMissing={isMissing("mortgageInsuranceAnnualPremium")}
                />
                <p className="mt-2 text-xs text-muted-foreground">
                  Payée en une fois&nbsp;? Elle compte seulement pour l&apos;année du paiement. Payée chaque mois ou chaque
                  année&nbsp;? Additionnez ce que vous avez payé {paidIn}. Rien payé {paidIn}&nbsp;? Mettez 0. Ce
                  montant s&apos;ajoute à vos remboursements, jusqu&apos;au maximum de l&apos;avantage.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <Checkbox
                  id="linkedToLoan"
                  checked={linkedToLoan ?? true}
                  onCheckedChange={(checked) =>
                    onLinkedToLoanChange(checked === true)
                  }
                />
                <Label
                  htmlFor="linkedToLoan"
                  className="text-sm text-muted-foreground"
                >
                  Cette assurance sert seulement à rembourser ce prêt si vous décédez. C&apos;est presque toujours le cas.
                </Label>
              </div>
              {linkedToLoan === false && (
                <p className="text-sm text-foreground">
                  Ce montant n&apos;est alors pas compté avec votre prêt. Comme assurance-vie, il peut donner une autre
                  réduction.{" "}
                  <button
                    type="button"
                    onClick={onOpenExpenses}
                    className="cursor-pointer font-semibold underline underline-offset-4"
                  >
                    L&apos;indiquer dans «&nbsp;Dépenses&nbsp;»
                  </button>
                </p>
              )}
            </div>
          )}

          {/* Other insurance: Show partner callout without fiscal angle */}
          {category === "other" && (
            <div className="mt-5 rounded-lg border border-border/40 bg-muted/30 p-4">
              <div className="mb-2 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-accent" />
                <p className="text-sm font-semibold text-foreground">
                  {"Optimisez vos assurances liées à votre logement"}
                </p>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {"En préparation dans Magifin : comparer vos assurances pour améliorer votre couverture ou réduire vos coûts."}
              </p>
            </div>
          )}
        </div>
      )}

      {/* NO: Show partner callout */}
      {value === "Non" && (
        <div className="mt-6 rounded-xl border border-border/60 bg-muted/30 p-4">
          <div className="mb-2 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-accent" />
            <p className="text-sm font-semibold text-foreground">
              {"Optimisez vos assurances liées à votre logement"}
            </p>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {"En préparation dans Magifin : comparer vos assurances pour améliorer votre couverture ou réduire vos coûts."}
          </p>
        </div>
      )}
    </div>
  )
}
