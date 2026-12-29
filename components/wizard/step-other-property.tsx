"use client"

import { Building2 } from "lucide-react"
import { PersonAmount, type PeopleProps } from "@/components/wizard/person-amounts"
import { StepHeading } from "@/components/wizard/step-heading"
import { YesNoChoice } from "@/components/wizard/yes-no-choice"
import type { YesNo } from "@/lib/wizard-store"
import { PROPERTY_FIELDS } from "@/lib/wizard/person-fields"

interface StepOtherPropertyProps {
  value: YesNo
  onChange: (value: YesNo) => void
  people: PeopleProps
}

export function StepOtherProperty({ value, onChange, people }: StepOtherPropertyProps) {
  return (
    <div>
      <StepHeading
        hint="Le logement où vous habitez n'est pas imposé. Vos autres biens le sont, sur la base de leur revenu cadastral."
        title="Possédez-vous un autre bien que votre logement&nbsp;?"
        text="Par exemple une seconde résidence, un terrain ou un appartement en location."
      />
      <YesNoChoice
        value={value}
        onChange={onChange}
        icon={Building2}
        yes="Je possède un autre bien"
        no="Seulement mon logement, ou aucun bien"
      />
      {value === "Oui" && (
        <div className="mt-8 space-y-6">
          <p className="text-sm text-muted-foreground">
            {people.partner
              ? "Si le bien vous appartient à deux, indiquez la part de chacun."
              : "Si vous n'êtes pas seul(e) propriétaire, indiquez seulement votre part."}{" "}
            Le revenu cadastral figure sur votre avertissement-extrait de rôle.
          </p>
          {PROPERTY_FIELDS.map((field) => (
            <PersonAmount key={field.id} field={field} {...people} />
          ))}
        </div>
      )}
    </div>
  )
}
