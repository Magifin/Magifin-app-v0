"use client"

import { Home, Building2 } from "lucide-react"
import { ChoiceCards, type Choice } from "@/components/wizard/choice-cards"
import { StepHeading } from "@/components/wizard/step-heading"
import type { PropertyUse } from "@/lib/wizard-store"

interface StepPropertyUseProps {
  value: PropertyUse
  onChange: (value: PropertyUse) => void
}

const propertyUseOptions: Choice<NonNullable<PropertyUse>>[] = [
  {
    value: "HabitationPropreUnique",
    label: "Habitation propre et unique",
    description: "Ce bien est votre seul logement et vous y habitez",
    icon: Home,
  },
  {
    value: "Autre",
    label: "Autre situation",
    description: "Seconde résidence, bien mis en location, etc.",
    icon: Building2,
  },
]

export function StepPropertyUse({ value, onChange }: StepPropertyUseProps) {
  return (
    <div>
      <StepHeading
        hint="L'habitation propre et unique bénéficie d'avantages fiscaux spécifiques en Belgique."
        title="Comment utilisez-vous ce bien&nbsp;?"
        text="L'usage du bien pour lequel vous remboursez le prêt."
      />
      <ChoiceCards options={propertyUseOptions} value={value} onChange={onChange} />
    </div>
  )
}
