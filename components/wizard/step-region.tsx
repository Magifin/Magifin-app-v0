"use client"

import { ChoicePills } from "@/components/wizard/choice-cards"
import { StepHeading } from "@/components/wizard/step-heading"
import { COVERED_PLACES, REGIONS } from "@/lib/coverage"
import type { Region } from "@/lib/wizard-store"

interface StepRegionProps {
  value: Region
  onChange: (value: Region) => void
}

const regions: { value: NonNullable<Region>; label: string }[] = [
  { value: "Wallonie", label: "Wallonie" },
  { value: "Bruxelles", label: "Bruxelles" },
  { value: "Flandre", label: "Flandre" },
]

export function StepRegion({ value, onChange }: StepRegionProps) {
  return (
    <div>
      <StepHeading
        hint="Les réductions d'impôt changent selon la région."
        title="Dans quelle région habitez-vous&nbsp;?"
        text="La région de votre domicile."
      />
      <ChoicePills options={regions} value={value} onChange={onChange} />

      {value !== null && !REGIONS[value].isCovered && (
        <p className="mt-4 rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground">
          Magifin calcule pour les personnes qui habitent {COVERED_PLACES}. Le calcul pour votre région n&apos;est pas encore
          disponible.
        </p>
      )}
    </div>
  )
}
