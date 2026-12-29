"use client"

import { useState } from "react"
import { AmountInput } from "@/components/wizard/amount-input"
import { PersonAmount, type PeopleProps } from "@/components/wizard/person-amounts"
import { formatCents } from "@/lib/formatMoney"
import { cn } from "@/lib/utils"
import { receivedFromDividendTax, taxOnReceivedDividends } from "@/lib/wizard/dividends"
import { DIVIDEND_FIELD } from "@/lib/wizard/person-fields"

const CHOICES = [
  { isReceived: false, label: "L'impôt retenu" },
  { isReceived: true, label: "Le montant reçu" },
]

/** The tax return asks the tax withheld, but many people only know what they received */
export function DividendAmount(people: PeopleProps) {
  const [isReceived, setIsReceived] = useState(false)
  return (
    <div>
      <p id="dividend-choice" className="text-sm font-semibold text-foreground">
        Quel montant connaissez-vous&nbsp;?
      </p>
      <div role="group" aria-labelledby="dividend-choice" className="mt-2 flex flex-wrap gap-2">
        {CHOICES.map((choice) => (
          <button
            key={choice.label}
            type="button"
            aria-pressed={isReceived === choice.isReceived}
            onClick={() => setIsReceived(choice.isReceived)}
            className={cn(
              "min-h-11 rounded-lg border px-4 text-sm font-semibold transition-colors",
              isReceived === choice.isReceived
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:border-primary/30",
            )}
          >
            {choice.label}
          </button>
        ))}
      </div>
      <div className="mt-5">
        {isReceived ? (
          <ReceivedDividends {...people} />
        ) : (
          <PersonAmount
            {...people}
            field={{
              ...DIVIDEND_FIELD,
              help: "Le montant est sur le relevé de votre banque. Vous pouvez aussi l'ajouter plus tard.",
            }}
          />
        )}
      </div>
    </div>
  )
}

function ReceivedDividends({ you, partner, onYouChange, onPartnerChange }: PeopleProps) {
  const columns = [
    { name: "Vous", tax: you.dividendTaxWithheld, onChange: onYouChange },
    ...(partner ? [{ name: "Partenaire", tax: partner.dividendTaxWithheld, onChange: onPartnerChange }] : []),
  ]
  return (
    <div>
      <p className="text-sm font-semibold text-foreground">Dividendes d&apos;actions reçus sur votre compte</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Le total de l&apos;année, sans les dividendes de fonds. Magifin calcule l&apos;impôt retenu, au taux habituel de
        30 %.
      </p>
      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-3">
        {columns.map(({ name, tax, onChange }) => (
          <div key={name}>
            {partner && <p className="mb-1 text-xs font-medium text-foreground">{name}</p>}
            <ReceivedAmount
              label={`Dividendes reçus, ${name}`}
              tax={tax}
              onTaxChange={(value) => onChange("dividendTaxWithheld", value)}
            />
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Pour certaines actions, la banque retient moins. Vérifiez l&apos;impôt retenu sur votre relevé avant de remplir
        votre déclaration.
      </p>
    </div>
  )
}

interface ReceivedAmountProps {
  label: string
  tax: number | undefined
  onTaxChange: (tax: number | undefined) => void
}

function ReceivedAmount({ label, tax, onTaxChange }: ReceivedAmountProps) {
  // Only the tax is saved. What was typed stays here, so that rounding never changes it.
  const [received, setReceived] = useState(() => (tax ? receivedFromDividendTax(tax) : undefined))
  return (
    <>
      <AmountInput
        value={received}
        onChange={(value) => {
          setReceived(value)
          onTaxChange(value === undefined ? undefined : taxOnReceivedDividends(value))
        }}
        aria-label={label}
      />
      {!!tax && (
        <p aria-live="polite" className="mt-1 text-sm text-foreground">
          Impôt retenu : <strong>{formatCents(tax)}</strong>
        </p>
      )}
    </>
  )
}
