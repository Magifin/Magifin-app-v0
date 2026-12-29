"use client"

import { useEffect, useState } from "react"
import { CreditCard } from "lucide-react"
import { Input } from "@/components/ui/input"
import { AmountInput } from "@/components/wizard/amount-input"
import { Counter } from "@/components/wizard/counter"
import { AmountName, useIsMissing } from "@/components/wizard/missing-amounts"
import { StepHeading } from "@/components/wizard/step-heading"
import { YesNoChoice } from "@/components/wizard/yes-no-choice"
import { cn } from "@/lib/utils"
import type { MortgageBorrowers, YesNo } from "@/lib/wizard-store"

interface StepMortgageProps {
  hasMortgagePayments: YesNo
  mortgageYear: number | null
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

const readYear = (text: string) => {
  const year = Number(text)
  return year >= 1970 && year <= new Date().getFullYear() ? year : null
}

function YearInput({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const [text, setText] = useState(value ? String(value) : "")
  useEffect(() => {
    if (value !== null && readYear(text) !== value) setText(String(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the value changes, not the text
  }, [value])
  const invalid = text.length === 4 && readYear(text) === null
  return (
    <>
      <Input
        id="mortgage-year"
        type="text"
        inputMode="numeric"
        maxLength={4}
        placeholder="Ex : 2019"
        value={text}
        aria-invalid={invalid}
        onChange={(e) => {
          setText(e.target.value)
          onChange(readYear(e.target.value))
        }}
        className="w-40"
      />
      {invalid && <p className="mt-1 text-xs text-destructive">Vérifiez l&apos;année.</p>}
    </>
  )
}

export function StepMortgage({
  hasMortgagePayments,
  mortgageYear,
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
  return (
    <div>
      <StepHeading
        hint="En Wallonie, l'avantage fiscal dépend surtout de l'année de votre prêt."
        title="Avez-vous remboursé un crédit hypothécaire cette année&nbsp;?"
        text="Ces montants figurent sur l'attestation fiscale annuelle de votre banque."
      />
      <YesNoChoice
        value={hasMortgagePayments}
        onChange={onHasChange}
        icon={CreditCard}
        yes="J'ai remboursé un prêt"
        no="Pas de remboursement cette année"
      />

      {hasMortgagePayments === "Oui" && (
        <div className="mt-8 flex flex-col gap-6">
          <div>
            <label htmlFor="mortgage-year" className="mb-2 block text-sm font-medium text-foreground">
              Année du prêt
            </label>
            <YearInput value={mortgageYear} onChange={onYearChange} />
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
          <div>
            <label htmlFor="mortgage-capital" className="mb-2 block text-sm font-medium text-foreground">
              Capital remboursé dans l&apos;année
            </label>
            <AmountInput
              id="mortgage-capital"
              value={mortgageCapital}
              onChange={(v) => onCapitalChange(v ?? null)}
            />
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
