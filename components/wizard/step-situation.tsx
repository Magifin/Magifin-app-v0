"use client"

import { User, Users, Heart, UserPlus } from "lucide-react"
import { ChoiceCards, type Choice } from "@/components/wizard/choice-cards"
import { StepHeading } from "@/components/wizard/step-heading"
import { Checkbox } from "@/components/ui/checkbox"
import { HealthNote } from "@/components/wizard/health-note"
import { InfoTip } from "@/components/wizard/info-tip"
import { DISABILITY, type Explanation } from "@/lib/wizard/explanations"
import { hasLegalPartner, isCouple, type HouseholdSituation, type WizardAnswers } from "@/lib/wizard-store"

interface StepSituationProps {
  answers: WizardAnswers
  onChange: (value: HouseholdSituation) => void
  onAnswer: (change: Partial<WizardAnswers>) => void
}

const situations: Choice<NonNullable<HouseholdSituation>>[] = [
  {
    value: "Isole",
    label: "Isolé(e)",
    description: "Célibataire, divorcé(e), veuf(ve) ou séparé(e) depuis une année précédente, avec ou sans enfants",
    icon: User,
  },
  {
    value: "Couple",
    label: "En couple (un revenu)",
    description: "Marié(e) ou cohabitant(e) légal(e), un seul de vous a un revenu",
    icon: Users,
  },
  {
    value: "CoupleDeuxRevenus",
    label: "En couple (deux revenus)",
    description: "Marié(e) ou cohabitant(e) légal(e), vous avez tous les deux un revenu",
    icon: UserPlus,
  },
  {
    value: "Cohabitant",
    label: "Cohabitation de fait",
    description: "Vous vivez avec votre partenaire sans statut légal. Chacun fait sa propre déclaration.",
    icon: Heart,
  },
]

export function StepSituation({ answers, onChange, onAnswer }: StepSituationProps) {
  const value = answers.householdSituation
  const couple = isCouple(answers)
  const incomeYear = answers.taxYear ? answers.taxYear - 1 : null
  const details: {
    label: string
    info?: Explanation
    checked: boolean
    onChange: (on: boolean) => void
  }[] = [
    ...(hasLegalPartner(answers)
      ? [
          {
            label: `Vous vous êtes mariés, ou déclarés cohabitants légaux, en ${incomeYear ?? "cours d'année"}`,
            checked: answers.marriedThisYear,
            onChange: (on: boolean) => onAnswer({ marriedThisYear: on }),
          },
        ]
      : []),
    {
      label: couple ? "Vous avez un handicap lourd reconnu" : "J'ai un handicap lourd reconnu",
      info: DISABILITY,
      checked: answers.you.severeDisability === true,
      onChange: (on: boolean) => onAnswer({ you: { ...answers.you, severeDisability: on } }),
    },
    ...(couple
      ? [
          {
            label: "Votre partenaire a un handicap lourd reconnu",
            info: DISABILITY,
            checked: answers.partner.severeDisability === true,
            onChange: (on: boolean) =>
              onAnswer({ partner: { ...answers.partner, severeDisability: on } }),
          },
          {
            label: "Vous avez tous les deux 66 ans ou plus",
            checked: answers.bothAged66,
            onChange: (on: boolean) => onAnswer({ bothAged66: on }),
          },
        ]
      : []),
  ]

  return (
    <div>
      <StepHeading
        hint="Un couple marié ou cohabitant légal fait une seule déclaration, et une partie du revenu peut être partagée."
        title="Quelle est votre situation familiale&nbsp;?"
        text="Choisissez la situation de votre ménage."
      />
      <ChoiceCards options={situations} value={value} onChange={onChange} />

      {value && (
        <div className="mt-6 space-y-3">
          {details.map((detail) => (
            <div key={detail.label} className="flex items-center gap-1">
              <label className="flex cursor-pointer items-center gap-3">
                <Checkbox
                  checked={detail.checked}
                  onCheckedChange={(on) => detail.onChange(on === true)}
                />
                <span className="text-sm text-foreground">{detail.label}</span>
              </label>
              {detail.info && <InfoTip {...detail.info} />}
            </div>
          ))}
          <HealthNote />
          {hasLegalPartner(answers) && (
            <p className="text-sm text-muted-foreground">
              {answers.marriedThisYear
                ? "Cette année-là, chacun remplit sa propre déclaration. Répondez pour vous seul(e), et n'indiquez vos enfants communs que dans une des deux. Décochez la case si vous étiez déjà cohabitants légaux avant votre mariage."
                : `Séparés ou veuf(ve) depuis ${incomeYear ?? "cette année"} : après une séparation sans divorce, la déclaration reste commune pour cette année-là. Après un décès, vous choisissez entre une déclaration commune (ce calcul) et deux séparées (Isolé(e)).`}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
