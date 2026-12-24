"use client"

import { cn } from "@/lib/utils"
import { User, Users, Heart, UserPlus } from "lucide-react"
import { MagiHint } from "@/components/wizard/magi-hint"
import { Checkbox } from "@/components/ui/checkbox"
import { hasLegalPartner, isCouple, type HouseholdSituation, type WizardAnswers } from "@/lib/wizard-store"

interface StepSituationProps {
  answers: WizardAnswers
  onChange: (value: HouseholdSituation) => void
  onAnswer: (change: Partial<WizardAnswers>) => void
}

const situations: {
  value: HouseholdSituation
  label: string
  description: string
  icon: typeof User
}[] = [
  {
    value: "Isole",
    label: "Isolé(e)",
    description: "Célibataire, divorcé(e), veuf(ve) ou séparé(e) depuis une année précédente, avec ou sans enfants",
    icon: User,
  },
  {
    value: "Couple",
    label: "En couple (un salaire)",
    description: "Marié(e) ou cohabitant(e) légal(e), un seul salaire",
    icon: Users,
  },
  {
    value: "CoupleDeuxRevenus",
    label: "En couple (deux salaires)",
    description: "Marié(e) ou cohabitant(e) légal(e), deux salaires",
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
  const details = [
    ...(hasLegalPartner(answers)
      ? [
          {
            label: `Vous vous êtes mariés, ou déclarés cohabitants légaux, en ${incomeYear ?? "cours d'année"}`,
            code: "code 1003",
            checked: answers.marriedThisYear,
            onChange: (on: boolean) => onAnswer({ marriedThisYear: on }),
          },
        ]
      : []),
    {
      label: couple ? "Vous avez un handicap lourd reconnu" : "J'ai un handicap lourd reconnu",
      code: "code 1028",
      checked: answers.you.severeDisability === true,
      onChange: (on: boolean) => onAnswer({ you: { ...answers.you, severeDisability: on } }),
    },
    ...(couple
      ? [
          {
            label: "Votre partenaire a un handicap lourd reconnu",
            code: "code 2028",
            checked: answers.partner.severeDisability === true,
            onChange: (on: boolean) =>
              onAnswer({ partner: { ...answers.partner, severeDisability: on } }),
          },
          {
            label: "Vous avez tous les deux 66 ans ou plus",
            code: undefined,
            checked: answers.bothAged66,
            onChange: (on: boolean) => onAnswer({ bothAged66: on }),
          },
        ]
      : []),
  ]

  return (
    <div>
      <MagiHint message="Votre situation familiale change beaucoup le calcul de votre impôt." />
      <h2 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-foreground sm:text-3xl">
        Quelle est votre situation familiale ?
      </h2>
      <p className="mt-2 text-muted-foreground">
        {"Sélectionnez la situation qui correspond à votre ménage."}
      </p>

      <div className="mt-8 flex flex-col gap-3">
        {situations.map((s) => (
          <button
            key={s.value}
            onClick={() => onChange(s.value)}
            className={cn(
              "flex items-center gap-4 rounded-xl border p-5 text-left transition-all",
              value === s.value
                ? "border-primary bg-primary/5 shadow-sm"
                : "border-border bg-card hover:border-primary/30"
            )}
          >
            <div
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                value === s.value
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              )}
            >
              <s.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-foreground">{s.label}</p>
              <p className="text-sm text-muted-foreground">{s.description}</p>
            </div>
          </button>
        ))}
      </div>

      {value && (
        <div className="mt-6 space-y-3">
          {details.map((detail) => (
            <label key={detail.label} className="flex cursor-pointer items-center gap-3">
              <Checkbox
                checked={detail.checked}
                onCheckedChange={(on) => detail.onChange(on === true)}
              />
              <span className="text-sm text-foreground">{detail.label}</span>
              {detail.code && <span className="text-xs text-muted-foreground">{detail.code}</span>}
            </label>
          ))}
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
