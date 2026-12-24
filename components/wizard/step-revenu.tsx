"use client"

import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { PersonAmount, type PeopleProps } from "@/components/wizard/person-amounts"
import { StepHeading } from "@/components/wizard/step-heading"
import { cn } from "@/lib/utils"
import type { IncomeBracket } from "@/lib/wizard-store"
import { SALARY_FIELDS } from "@/lib/wizard/person-fields"

interface StepRevenuProps {
  incomeBracket: IncomeBracket
  onIncomeBracketChange: (value: IncomeBracket) => void
  people: PeopleProps
  /** Null as soon as an income is filled in */
  noIncome: { value: boolean; onChange: (value: boolean) => void } | null
  incomeYear: number | null
}

const BRACKETS: { value: NonNullable<IncomeBracket>; label: string }[] = [
  { value: "0-20000", label: "Moins de 20 000 €" },
  { value: "20000-35000", label: "20 000 € à 35 000 €" },
  { value: "35000-50000", label: "35 000 € à 50 000 €" },
  { value: "50000-80000", label: "50 000 € à 80 000 €" },
  { value: "80000+", label: "Plus de 80 000 €" },
]

export function StepRevenu({ incomeBracket, onIncomeBracketChange, people, noIncome, incomeYear }: StepRevenuProps) {
  const hasSalary = (people.you.salary ?? 0) > 0
  const [showBrackets, setShowBrackets] = useState(incomeBracket !== null && !hasSalary)

  return (
    <div>
      <StepHeading
        hint="Prenez la fiche fiscale 281.10 de votre employeur. Vous y trouverez ces trois montants."
        title="Votre salaire et les impôts déjà retenus"
        text="Plus vos montants sont exacts, plus l'estimation est précise."
      />

      <div className="mt-8 space-y-7">
        {SALARY_FIELDS.map((field) => (
          <PersonAmount key={field.id} field={field} {...people} />
        ))}

        {noIncome && (
          <label className="flex cursor-pointer items-start gap-3 border-t border-border pt-6 text-sm">
            <Checkbox
              checked={noIncome.value}
              onCheckedChange={(checked) => noIncome.onChange(checked === true)}
              className="mt-0.5"
            />
            <span>
              <span className="font-medium text-foreground">
                Aucun revenu{incomeYear ? ` en ${incomeYear}` : ""}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Ni salaire, ni pension, ni chômage, ni autre allocation.
              </span>
            </span>
          </label>
        )}

        {!hasSalary && !noIncome?.value && (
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
