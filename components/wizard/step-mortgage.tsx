"use client"

import { CreditCard } from "lucide-react"
import { AmountInput } from "@/components/wizard/amount-input"
import { Counter } from "@/components/wizard/counter"
import { AmountName, useIsMissing } from "@/components/wizard/missing-amounts"
import { StepHeading } from "@/components/wizard/step-heading"
import { YearInput } from "@/components/wizard/year-input"
import { YesNoChoice } from "@/components/wizard/yes-no-choice"
import { cn } from "@/lib/utils"
import type { MortgageBorrowers, YesNo } from "@/lib/wizard-store"

interface StepMortgageProps {
  hasMortgagePayments: YesNo
  mortgageYear: number | null
  /** Not for amounts that a tax return already limited */
  needsYear: boolean
  /** Interest on a loan for another property no longer counts */
  hasInterest: boolean
  /** One amount for both */
  isInterestIncluded: boolean
  taxYear: number | null
  mortgageInterest: number | null
  mortgageCapital: number | null
  /** Null when the person files alone */
  /** Null when this loan does not need them */
  loanAmount: { value: number | null; onChange: (value: number | null) => void } | null
  oldLoan: {
    children: number
    onChildrenChange: (value: number) => void
    cadastralIncome: number | null
    onCadastralIncomeChange: (value: number | null) => void
  } | null
  borrowers: { value: MortgageBorrowers; onChange: (value: MortgageBorrowers) => void } | null
  onHasChange: (value: YesNo) => void
  onYearChange: (value: number | null) => void
  onInterestChange: (value: number | null) => void
  onCapitalChange: (value: number | null) => void
}

const BORROWERS: { value: NonNullable<MortgageBorrowers>; label: string }[] = [
  { value: "both", label: "Nous deux" },
  { value: "you", label: "Vous" },
  { value: "partner", label: "Votre partenaire" },
]

export function StepMortgage({
  hasMortgagePayments,
  mortgageYear,
  needsYear,
  hasInterest,
  isInterestIncluded,
  taxYear,
  mortgageInterest,
  mortgageCapital,
  loanAmount,
  oldLoan,
  borrowers,
  onHasChange,
  onYearChange,
  onInterestChange,
  onCapitalChange,
}: StepMortgageProps) {
  const isMissing = useIsMissing()
  const paidIn = taxYear ? `en ${taxYear - 1}` : "dans l'année"
  const total =
    mortgageInterest === null && mortgageCapital === null ? null : (mortgageInterest ?? 0) + (mortgageCapital ?? 0)
  return (
    <div>
      <StepHeading
        hintTitle="Comment un prêt baisse votre impôt"
        hint="En Wallonie, l'avantage dépend surtout de l'année de votre prêt. Il a toujours un maximum."
        hintPoints={[
          "Prêt de 2016 à 2024 (chèque habitat)\u00A0: chaque euro remboursé compte, avec les intérêts et l'assurance du prêt, jusqu'à 1\u00A0520\u00A0€ par personne, plus 125\u00A0€ par enfant à charge.",
          "Ce maximum baisse quand votre revenu augmente. Après 10 ans, il est divisé par deux.",
          "Prêt de 2005 à 2015 (bonus logement)\u00A0: un autre calcul, aussi avec un maximum par personne.",
          "Prêt conclu à partir de 2025\u00A0: plus d'avantage fiscal.",
          "Rembourser plus que le maximum n'ajoute rien.",
        ]}
        title={`Avez-vous remboursé un crédit hypothécaire ${paidIn}\u00A0?`}
        text="Ces montants figurent sur l'attestation fiscale annuelle de votre banque."
      />
      <YesNoChoice
        value={hasMortgagePayments}
        onChange={onHasChange}
        icon={CreditCard}
        yes="J'ai remboursé un prêt"
        no={`Pas de remboursement ${paidIn}`}
      />

      {hasMortgagePayments === "Oui" && (
        <div className="mt-8 flex flex-col gap-6">
          {!needsYear && (
            <p className="text-sm text-foreground">
              Ces montants viennent de votre déclaration, qui contient déjà la partie qui compte. L&apos;année du prêt
              n&apos;est pas nécessaire.
            </p>
          )}
          {needsYear && (
          <div>
            <label htmlFor="mortgage-year" className="mb-2 block text-sm font-medium text-foreground">
              <AmountName id="mortgageYear">Année du prêt</AmountName>
            </label>
            <YearInput
              id="mortgage-year"
              value={mortgageYear}
              onChange={onYearChange}
              isMissing={isMissing("mortgageYear")}
            />
            <p className="mt-2 text-xs text-muted-foreground">
              Si vous avez refinancé votre prêt, indiquez l&apos;année du premier.
            </p>
            {mortgageYear !== null && mortgageYear >= 2025 && (
              <p className="mt-2 text-sm text-foreground">
                La Wallonie n&apos;accorde plus d&apos;avantage fiscal pour les prêts conclus à partir
                de 2025.
              </p>
            )}
            {mortgageYear !== null && mortgageYear < 1989 && (
              <p className="mt-2 text-sm text-foreground">
                L&apos;avantage des prêts conclus avant 1989 n&apos;est pas compris dans le calcul.
              </p>
            )}
          </div>
          )}

          {loanAmount && (
            <div>
              <label htmlFor="mortgage-amount" className="mb-2 block text-sm font-medium text-foreground">
                <AmountName id="mortgageAmount">Montant total emprunté au départ</AmountName>
              </label>
              <AmountInput
                id="mortgage-amount"
                value={loanAmount.value}
                onChange={(v) => loanAmount.onChange(v ?? null)}
                isMissing={isMissing("mortgageAmount")}
              />
              <p className="mt-2 text-xs text-muted-foreground">
                Pour ce prêt, seule une première partie du montant emprunté donne un avantage. Pour un prêt
                en francs belges, divisez par 40,3399.
              </p>
            </div>
          )}

          {oldLoan && (
            <>
              <Counter
                label={`Enfants à votre charge le 1er janvier ${(mortgageYear ?? 0) + 1}`}
                value={oldLoan.children}
                onChange={oldLoan.onChildrenChange}
              />
              <div>
                <label htmlFor="own-cadastral" className="mb-2 block text-sm font-medium text-foreground">
                  <AmountName id="ownCadastralIncome">Revenu cadastral de votre logement</AmountName>
                </label>
                <AmountInput
                  id="own-cadastral"
                  value={oldLoan.cadastralIncome}
                  onChange={(v) => oldLoan.onCadastralIncomeChange(v ?? null)}
                  isMissing={isMissing("ownCadastralIncome")}
                />
                <p className="mt-2 text-xs text-muted-foreground">
                  Montant non indexé. Il figure sur votre avertissement-extrait de rôle du
                  précompte immobilier.
                </p>
              </div>
            </>
          )}

          {isInterestIncluded ? null : hasInterest ? (
            <div>
              <label htmlFor="mortgage-interest" className="mb-2 block text-sm font-medium text-foreground">
                Intérêts payés dans l&apos;année
              </label>
              <AmountInput
                id="mortgage-interest"
                value={mortgageInterest}
                onChange={(v) => onInterestChange(v ?? null)}
              />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Pour un bien où vous n&apos;habitez pas, les intérêts ne donnent plus d&apos;avantage depuis la
              déclaration 2026. Magifin ne les demande donc pas.
            </p>
          )}
          <div>
            <label htmlFor="mortgage-capital" className="mb-2 block text-sm font-medium text-foreground">
              {isInterestIncluded ? `Total remboursé ${paidIn}, intérêts compris` : "Capital remboursé dans l'année"}
            </label>
            <AmountInput
              id="mortgage-capital"
              value={isInterestIncluded ? total : mortgageCapital}
              onChange={(v) => {
                onCapitalChange(v ?? null)
                if (isInterestIncluded && mortgageInterest !== null) onInterestChange(null)
              }}
            />
            {isInterestIncluded && (
              <p className="mt-2 text-xs text-muted-foreground">
                Additionnez vos mensualités {taxYear ? `de ${taxYear - 1}` : "de l'année"}, sans l&apos;assurance. Le montant exact est sur
                l&apos;attestation de votre banque. L&apos;avantage a un maximum par personne&nbsp;: au-delà, rembourser plus n&apos;ajoute
                rien.
              </p>
            )}
          </div>

          {borrowers && (
            <div>
              <p className="mb-2 text-sm font-medium text-foreground">Qui a emprunté&nbsp;?</p>
              <div className="flex flex-wrap gap-2">
                {BORROWERS.map((option) => {
                  const selected = (borrowers.value ?? "both") === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => borrowers.onChange(option.value)}
                      className={cn(
                        "rounded-lg border px-4 py-2 text-sm font-medium transition-all",
                        selected
                          ? "border-primary bg-primary/5 text-primary"
                          : "border-border text-foreground hover:border-primary/30",
                      )}
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                À deux, les paiements sont partagés en parts égales.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
