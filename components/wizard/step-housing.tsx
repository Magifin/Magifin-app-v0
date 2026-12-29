"use client"

import { Home, Key, Building } from "lucide-react"
import { ChoiceCards, type Choice } from "@/components/wizard/choice-cards"
import { StepHeading } from "@/components/wizard/step-heading"
import type { HousingStatus } from "@/lib/wizard-store"

interface StepHousingProps {
  value: HousingStatus
  onChange: (value: HousingStatus) => void
}

const housingOptions: Choice<NonNullable<HousingStatus>>[] = [
  {
    value: "Locataire",
    label: "Locataire",
    description: "Vous louez votre logement",
    icon: Key,
  },
  {
    value: "ProprietaireAvecPret",
    label: "Propriétaire avec prêt",
    description: "Vous êtes propriétaire et remboursez un crédit hypothécaire",
    icon: Home,
  },
  {
    value: "ProprietaireSansPret",
    label: "Propriétaire sans prêt",
    description: "Vous êtes propriétaire sans crédit en cours",
    icon: Building,
  },
]

export function StepHousing({ value, onChange }: StepHousingProps) {
  return (
    <div>
      <StepHeading
        hint="Votre situation de logement peut ouvrir des droits fiscaux importants, surtout si vous êtes propriétaire."
        title="Quelle est votre situation de logement&nbsp;?"
        text="Le logement où vous habitez."
      />
      <ChoiceCards options={housingOptions} value={value} onChange={onChange} />
    </div>
  )
}
