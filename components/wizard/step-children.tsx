"use client"

import { Counter } from "@/components/wizard/counter"
import { StepHeading } from "@/components/wizard/step-heading"
import { HealthNote } from "@/components/wizard/health-note"
import { cn } from "@/lib/utils"
import { CHILD_DISABILITY, DEPENDANT_66, OTHER_DEPENDANT, childrenHint } from "@/lib/wizard/explanations"
import type { WizardAnswers } from "@/lib/wizard-store"

type CountKey =
  | "children"
  | "childrenDisabled"
  | "childrenUnderThree"
  | "sharedChildren"
  | "sharedChildrenDisabled"
  | "sharedChildrenUnderThree"
  | "dependants66"
  | "otherDependants"

interface StepChildrenProps {
  answers: WizardAnswers
  onChange: (key: CountKey, value: number) => void
}

/** From here on, the exact number is asked with plus and minus */
const MANY = 5

export function StepChildren({ answers, onChange }: StepChildrenProps) {
  const year = answers.taxYear ?? ""
  // The details of a group never exceed the number of children in it
  const changeGroup = (key: CountKey, details: CountKey[], value: number) => {
    onChange(key, value)
    for (const detail of details) if (answers[detail] > value) onChange(detail, value)
  }

  const setChildren = (value: number) =>
    changeGroup("children", ["childrenDisabled", "childrenUnderThree"], value)

  const childDetails = (disabled: CountKey, underThree: CountKey, max: number) => (
    <div className="divide-y divide-border/60">
      <Counter
        label="Dont avec un handicap lourd"
        help="Handicap reconnu d'au moins 66&nbsp;%"
        info={CHILD_DISABILITY}
        value={answers[disabled]}
        max={max}
        onChange={(v) => onChange(disabled, v)}
      />
      <Counter
        label={`Dont moins de 3 ans au 1er janvier ${year}`}
        help="Seulement si vous ne déclarez pas de frais de garde pour cet enfant"
        value={answers[underThree]}
        max={max}
        onChange={(v) => onChange(underThree, v)}
      />
    </div>
  )

  return (
    <div>
      <StepHeading
        hintTitle="Quels enfants comptent&nbsp;?"
        hint={childrenHint(answers.taxYear)}
        title="Combien d'enfants avez-vous à charge&nbsp;?"
        text={`Comptez la situation au 1er janvier ${year}. Les enfants en garde alternée viennent en dessous.`}
      />

      <div role="group" aria-label="Enfants à charge" className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-6">
        {[0, 1, 2, 3, 4, MANY].map((count) => {
          const isSelected = count === MANY ? answers.children >= MANY : answers.children === count
          return (
            <button
              key={count}
              type="button"
              aria-pressed={isSelected}
              onClick={() => !isSelected && setChildren(count)}
              className={cn(
                "min-h-16 rounded-2xl border-2 px-2 font-[family-name:var(--font-heading)] font-bold transition-colors",
                count === 0 || count === MANY ? "text-base" : "text-xl",
                isSelected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary/40",
              )}
            >
              {count === 0 ? "Aucun" : count === MANY ? `${MANY} ou plus` : count}
            </button>
          )
        })}
      </div>
      {answers.children > 0 && (
        <div className="mt-4 divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-card">
          {answers.children >= MANY && (
            <Counter label="Nombre exact d'enfants à charge" value={answers.children} onChange={setChildren} />
          )}
          {childDetails("childrenDisabled", "childrenUnderThree", answers.children)}
        </div>
      )}

      <h2 className="mt-10 font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">
        Quelqu&apos;un d&apos;autre à charge&nbsp;?
      </h2>
      <div className="mt-3 divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-card">
        <Counter
          label="Enfants en garde alternée"
          help="L'avantage est partagé entre les deux parents. Ne les comptez pas ci-dessus."
          value={answers.sharedChildren}
          onChange={(v) =>
            changeGroup("sharedChildren", ["sharedChildrenDisabled", "sharedChildrenUnderThree"], v)
          }
        />
        {answers.sharedChildren > 0 &&
          childDetails("sharedChildrenDisabled", "sharedChildrenUnderThree", answers.sharedChildren)}
        <Counter
          label="Parents de 66 ans ou plus en situation de dépendance"
          help="Aussi vos grands-parents, frères et sœurs."
          info={DEPENDANT_66}
          value={answers.dependants66}
          onChange={(v) => onChange("dependants66", v)}
        />
        <Counter
          label="Autres personnes à charge"
          info={OTHER_DEPENDANT}
          value={answers.otherDependants}
          onChange={(v) => onChange("otherDependants", v)}
        />
      </div>
      {answers.children + answers.sharedChildren > 0 && (
        <div className="mt-4">
          <HealthNote />
        </div>
      )}
    </div>
  )
}
