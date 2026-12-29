"use client"

import { useState, type ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { NoIncome, type NoIncomeProps } from "@/components/wizard/no-income"
import { PersonAmount, type PeopleProps } from "@/components/wizard/person-amounts"
import { PersonChoice } from "@/components/wizard/person-choice"
import { StepHeading } from "@/components/wizard/step-heading"
import { formatMoney } from "@/lib/formatMoney"
import { cn } from "@/lib/utils"
import type { IncomeBracket } from "@/lib/wizard-store"
import { isWithheldAboveSalary } from "@/lib/wizard/people"
import { PUBLIC_SERVANT_FIELD, SALARY_FIELDS } from "@/lib/wizard/person-fields"

interface StepRevenuProps {
  /** A way to fill in the amounts from a document */
  document: ReactNode
  incomeBracket: IncomeBracket
  onIncomeBracketChange: (value: IncomeBracket) => void
  people: PeopleProps
  /** Null as soon as an income is filled in */
  noIncome: NoIncomeProps | null
  /** Self-employed as the main status: the salary is then an extra */
  isSelfEmployed: boolean
  /** The pension itself was asked on the page before */
  isPensioner: boolean
  isCouple: boolean
  alsoSelfEmployed: boolean
  onAlsoSelfEmployedChange: (value: boolean) => void
}

const BRACKETS: { value: NonNullable<IncomeBracket>; label: string }[] = [
  { value: "0-20000", label: "Moins de 20 000\u00A0€" },
  { value: "20000-35000", label: "20 000\u00A0€ à 35 000\u00A0€" },
  { value: "35000-50000", label: "35 000\u00A0€ à 50 000\u00A0€" },
  { value: "50000-80000", label: "50 000\u00A0€ à 80 000\u00A0€" },
  { value: "80000+", label: "Plus de 80 000\u00A0€" },
]

export function StepRevenu({
  document,
  incomeBracket,
  onIncomeBracketChange,
  people,
  noIncome,
  isSelfEmployed,
  isPensioner,
  isCouple,
  alsoSelfEmployed,
  onAlsoSelfEmployedChange,
}: StepRevenuProps) {
  const hasSalary = (people.you.salary ?? 0) > 0
  const toCheck = [
    { name: "Vous", details: people.you },
    { name: "Partenaire", details: people.partner },
  ].filter(({ details }) => details && isWithheldAboveSalary(details))
  const [showBrackets, setShowBrackets] = useState(incomeBracket !== null && !hasSalary)

  return (
    <div>
      <StepHeading
        hintTitle="Où trouver ces montants&nbsp;?"
        hint="Prenez la fiche fiscale 281.10 de votre employeur. Vous y trouverez ces trois montants."
        title={isPensioner ? "L'impôt déjà retenu sur votre pension" : "Votre salaire et les impôts déjà retenus"}
        text={
          isSelfEmployed
            ? "N'indiquez pas vos revenus d'indépendant ici. Pour une pension ou une allocation, remplissez seulement l'impôt déjà retenu : son montant vient avec vos autres revenus."
            : isPensioner
              ? "Il est sur la fiche 281.11 de votre pension. Remplissez aussi le salaire si vous en avez encore eu un, sinon laissez-le vide."
              : "Plus vos montants sont exacts, plus l'estimation est précise."
        }
        document={document}
      />

      <div className="mt-8 space-y-7">
        {SALARY_FIELDS.map((field) => (
          <div key={field.id}>
            <PersonAmount field={field} {...people} />
            {field.id === "taxWithheld" && (
              <div role="status">
                {toCheck.map(({ name, details }) => (
                  <p
                    key={name}
                    className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm text-foreground"
                  >
                    <strong>{people.partner ? `${name} : vérifiez` : "Vérifiez"} vos montants.</strong> L&apos;impôt
                    retenu ({formatMoney(details?.taxWithheld ?? 0)}) est plus élevé que le salaire (
                    {formatMoney(details?.salary ?? 0)}).
                  </p>
                ))}
              </div>
            )}
          </div>
        ))}

        {(hasSalary || (people.partner?.salary ?? 0) > 0) && (
          <PersonChoice field={PUBLIC_SERVANT_FIELD} {...people} />
        )}

        {!isSelfEmployed && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card p-4 text-sm hover:border-primary/40">
            <Checkbox
              checked={alsoSelfEmployed}
              onCheckedChange={(on) => onAlsoSelfEmployedChange(on === true)}
              className="mt-0.5"
            />
            <span>
              <span className="font-medium text-foreground">
                {isCouple ? "L'un de nous a une activité d'indépendant" : "J'ai aussi une activité d'indépendant"}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Même complémentaire. Les montants sont demandés à la page suivante.
              </span>
            </span>
          </label>
        )}

        {noIncome && !isSelfEmployed && !alsoSelfEmployed && <NoIncome {...noIncome} />}

        {!hasSalary && !noIncome?.value && !isSelfEmployed && (
          <div className="border-t border-border pt-6">
            <button
              type="button"
              aria-expanded={showBrackets}
              onClick={() => setShowBrackets(!showBrackets)}
              className="flex w-full items-center justify-between text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <span className="font-medium">Je ne connais pas mon salaire exact</span>
              <ChevronDown
                className={cn("h-4 w-4 transition-transform duration-200", showBrackets && "rotate-180")}
              />
            </button>

            {showBrackets && (
              <div className="mt-4">
                <p className="mb-3 text-xs text-muted-foreground">
                  Choisissez votre salaire brut annuel. Le résultat sera approximatif.
                </p>
                <div className="flex flex-col gap-2">
                  {BRACKETS.map((bracket) => {
                    const selected = incomeBracket === bracket.value
                    return (
                      <button
                        key={bracket.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onIncomeBracketChange(selected ? null : bracket.value)}
                        className={cn(
                          "rounded-lg border p-3 text-left text-sm font-medium text-foreground transition-all",
                          selected
                            ? "border-primary bg-primary/5 shadow-sm"
                            : "border-border/50 bg-muted/20 hover:border-primary/30",
                        )}
                      >
                        {bracket.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
