"use client"

import { Counter } from "@/components/wizard/counter"
import { StepHeading } from "@/components/wizard/step-heading"
import { HealthNote } from "@/components/wizard/health-note"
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

export function StepChildren({ answers, onChange }: StepChildrenProps) {
  const year = answers.taxYear ?? ""
  // The details of a group never exceed the number of children in it
  const changeGroup = (key: CountKey, details: CountKey[], value: number) => {
    onChange(key, value)
    for (const detail of details) if (answers[detail] > value) onChange(detail, value)
  }

  const childDetails = (disabled: CountKey, underThree: CountKey, max: number) => (
    <div className="bg-muted/30 pl-4">
      <Counter
        label="Dont avec un handicap lourd"
        help="Handicap reconnu d'au moins 66 %"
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
        hint="Chaque personne à charge augmente la partie de vos revenus qui n'est pas imposée."
        title="Qui avez-vous à charge ?"
        text={`Comptez la situation au 1er janvier ${year}.`}
      />

      <div className="mt-8 divide-y divide-border/60 rounded-xl border border-border bg-card">
        <Counter
          label="Enfants à charge"
          value={answers.children}
          onChange={(v) => changeGroup("children", ["childrenDisabled", "childrenUnderThree"], v)}
        />
        {answers.children > 0 &&
          childDetails("childrenDisabled", "childrenUnderThree", answers.children)}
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
          value={answers.dependants66}
          onChange={(v) => onChange("dependants66", v)}
        />
        <Counter
          label="Autres personnes à charge"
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
