"use client"

import { useState } from "react"
import { AmountInput } from "@/components/wizard/amount-input"
import { InfoTip } from "@/components/wizard/info-tip"
import { AmountName } from "@/components/wizard/missing-amounts"
import { PersonAmount, type PeopleProps } from "@/components/wizard/person-amounts"
import { useKeptAmounts } from "@/components/wizard/use-kept-amounts"
import { formatCents } from "@/lib/formatMoney"
import { cn } from "@/lib/utils"
import { receivedFromDividendTax, taxOnReceivedDividends } from "@/lib/wizard/dividends"
import { DIVIDEND_FIELD, FOREIGN_DIVIDEND_FIELD, type PersonFieldId } from "@/lib/wizard/person-fields"

const CHOICES = [
  { isReceived: false, label: "L'impôt retenu" },
  { isReceived: true, label: "Le montant reçu" },
]

const PLACES = [
  { field: DIVIDEND_FIELD, label: "Banque ou courtier belge", examples: "Bolero, Keytrade, Saxo…" },
  { field: FOREIGN_DIVIDEND_FIELD, label: "Courtier étranger", examples: "DEGIRO, Interactive Brokers, eToro…" },
]

/** A Belgian bank has already withheld the tax. A foreign broker normally has not: then there is nothing to get back. */
export function DividendAmount(people: PeopleProps) {
  const kept = useKeptAmounts()
  const isFilled = (id: PersonFieldId) => (people.you[id] ?? people.partner?.[id]) !== undefined
  const [opened, setOpened] = useState<PersonFieldId[]>([])
  const isOpen = (id: PersonFieldId) => opened.includes(id) || isFilled(id)
  const keepOpen =
    (change: PeopleProps["onYouChange"]): PeopleProps["onYouChange"] =>
    (id, value) => {
      setOpened((ids) => (ids.includes(id) ? ids : [...ids, id]))
      change(id, value)
    }
  const props = {
    ...people,
    onYouChange: keepOpen(people.onYouChange),
    onPartnerChange: keepOpen(people.onPartnerChange),
  }
  const toggle = (id: PersonFieldId) => {
    if (!isOpen(id)) {
      setOpened((ids) => [...ids, id])
      return kept.reopen([id])
    }
    setOpened((ids) => ids.filter((other) => other !== id))
    kept.close([id])
  }
  return (
    <div>
      <div className="flex items-center gap-1">
        <p id="dividend-place" className="text-sm font-semibold text-foreground">
          <AmountName id="dividends">Choisissez où vous avez reçu ces dividendes</AmountName>
        </p>
        <InfoTip
          term="Banque belge ou courtier étranger"
          text={"Une banque belge retient en général 30\u00A0% d'impôt et vous verse le reste. Trade Republic le fait aussi si l'IBAN de votre compte commence par BE. Un courtier étranger ne retient en général pas l'impôt belge : vous devez déclarer ces dividendes. Exception : sur les dividendes de sociétés belges, l'impôt est déjà retenu. Ajoutez-les à «\u00A0Banque ou courtier belge\u00A0»."}
        />
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">Vous pouvez choisir les deux.</p>
      <div role="group" aria-labelledby="dividend-place" className="mt-2 grid gap-2 sm:grid-cols-2">
        {PLACES.map(({ field, label, examples }) => (
          <button
            key={field.id}
            type="button"
            aria-pressed={isOpen(field.id)}
            onClick={() => toggle(field.id)}
            className={cn(
              "rounded-lg border px-4 py-2.5 text-left text-sm font-semibold transition-colors",
              isOpen(field.id)
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:border-primary/30",
            )}
          >
            {label}
            <span className={cn("block text-xs font-normal", !isOpen(field.id) && "text-muted-foreground")}>{examples}</span>
          </button>
        ))}
      </div>
      {isOpen(DIVIDEND_FIELD.id) && (
        <div className="mt-5 border-t border-border pt-5">
          <BelgianDividends {...props} />
        </div>
      )}
      {isOpen(FOREIGN_DIVIDEND_FIELD.id) && (
        <div className="mt-5 border-t border-border pt-5">
          <PersonAmount {...props} field={FOREIGN_DIVIDEND_FIELD} />
          <p className="mt-3 text-xs text-muted-foreground">
            Magifin retire la partie exonérée et calcule l&apos;impôt de 30&nbsp;% sur le reste.
          </p>
        </div>
      )}
      <p className="mt-5 text-xs text-muted-foreground">
        Les dividendes de votre propre société ne sont pas encore calculés. Ne les ajoutez pas ici.
      </p>
    </div>
  )
}

/** The tax return asks the tax withheld, but many people only know what they received */
function BelgianDividends(people: PeopleProps) {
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
