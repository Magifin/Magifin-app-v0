"use client"

import { Building2 } from "lucide-react"
import { PersonAmount, type PeopleProps } from "@/components/wizard/person-amounts"
import { StepHeading } from "@/components/wizard/step-heading"
import { YesNoChoice } from "@/components/wizard/yes-no-choice"
import type { YesNo } from "@/lib/wizard-store"
import { PROPERTY_FIELDS, type PersonField } from "@/lib/wizard/person-fields"

interface StepOtherPropertyProps {
  value: YesNo
  taxYear: number | null
  /** The question about the loan already asks for the loan of this property */
  hasLoanQuestion: boolean
  onChange: (value: YesNo) => void
  people: PeopleProps
}

export function StepOtherProperty({ value, taxYear, hasLoanQuestion, onChange, people }: StepOtherPropertyProps) {
  const isAsked = ({ id, untilYear = Infinity }: PersonField) => {
    if (id !== "otherLoanInterest" && id !== "otherLoanCapital") return true
    if (hasLoanQuestion || (taxYear ?? 0) > untilYear) return false
    // Only an amount that a tax return already limited to the part that counts
    return id === "otherLoanInterest" || [people.you, people.partner].some((person) => person?.[id])
  }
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
          {PROPERTY_FIELDS.filter(isAsked).map((field) => (
            <PersonAmount key={field.id} field={field} {...people} />
          ))}
        </div>
      )}
    </div>
  )
}
