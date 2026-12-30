"use client"

import { Briefcase, Building2, Coffee, GraduationCap, Stethoscope } from "lucide-react"
import { ChoiceCards, type Choice } from "@/components/wizard/choice-cards"
import { StepHeading } from "@/components/wizard/step-heading"
import type { Status } from "@/lib/wizard-store"

interface StepStatusProps {
  value: Status
  onChange: (value: Status) => void
}

const statuses: Choice<NonNullable<Status>>[] = [
  {
    value: "Salarie",
    label: "Salarié(e)",
    description: "Vous êtes employé(e) ou ouvrier/ère",
    icon: Briefcase,
  },
  {
    value: "Independant",
    label: "Indépendant(e)",
    description: "Vous êtes travailleur indépendant ou gérant de société",
    icon: Building2,
  },
  {
    value: "Retraite",
    label: "Retraité(e)",
    description: "Vous êtes pensionné(e) ou prépensionné(e)",
    icon: Coffee,
  },
  {
    value: "Allocation",
    label: "Au chômage ou en maladie",
    description: "Vous recevez surtout une allocation de chômage ou de mutuelle",
    icon: Stethoscope,
  },
  {
    value: "Etudiant",
    label: "Étudiant(e)",
    description: "Vous êtes étudiant(e) ou en formation",
    icon: GraduationCap,
  },
]

export function StepStatus({ value, onChange }: StepStatusProps) {
  return (
    <div>
      <StepHeading
        hint="Un salarié, un indépendant et un pensionné n'ont pas droit aux mêmes déductions."
        title="Quel est votre statut professionnel&nbsp;?"
        text="Choisissez votre activité principale."
      />
      <ChoiceCards options={statuses} value={value} onChange={onChange} />

      {value === "Etudiant" && (
        <p className="mt-6 rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground">
          Le calcul n&apos;est pas encore disponible pour les étudiants.
        </p>
      )}
    </div>
  )
}
