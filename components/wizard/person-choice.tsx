"use client"

import { Checkbox } from "@/components/ui/checkbox"
import { InfoTip } from "@/components/wizard/info-tip"
import type { PeopleProps } from "@/components/wizard/person-amounts"
import type { PersonField } from "@/lib/wizard/person-fields"

/** A box to tick for each person of the declaration */
export function PersonChoice({ field, ...people }: PeopleProps & { field: PersonField }) {
  const columns = [
    { name: "Vous", details: people.you, onChange: people.onYouChange },
    ...(people.partner
      ? [{ name: "Partenaire", details: people.partner, onChange: people.onPartnerChange }]
      : []),
  ]
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <div className="flex items-center gap-1">
        <p className="text-sm text-foreground">{field.label}</p>
        {field.info && <InfoTip term={field.label} text={field.info} />}
      </div>
      {columns.map(({ name, details, onChange }) => (
        <label key={name} className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <Checkbox
            checked={Boolean(details[field.id])}
            onCheckedChange={(on) => onChange(field.id, on === true ? 1 : undefined)}
            aria-label={`${field.label}, ${name}`}
          />
          {people.partner ? name : "Oui"}
        </label>
      ))}
    </div>
  )
}
