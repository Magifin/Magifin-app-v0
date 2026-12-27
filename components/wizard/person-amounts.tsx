"use client"

import { AmountInput } from "@/components/wizard/amount-input"
import { InfoTip } from "@/components/wizard/info-tip"
import { AmountName, useIsMissing } from "@/components/wizard/missing-amounts"
import { cn } from "@/lib/utils"
import type { PersonDetails, PersonField, PersonFieldId } from "@/lib/wizard/person-fields"

export interface PeopleProps {
  you: PersonDetails
  /** Null when the person files alone */
  partner: PersonDetails | null
  onYouChange: (id: PersonFieldId, value: number | undefined) => void
  onPartnerChange: (id: PersonFieldId, value: number | undefined) => void
}

/** One amount, asked to each person of the declaration */
export function PersonAmount({ field, ...people }: PeopleProps & { field: PersonField }) {
  const isMissing = useIsMissing()
  const columns = [
    { person: "you" as const, name: "Vous", details: people.you, onChange: people.onYouChange },
    ...(people.partner
      ? [{ person: "partner" as const, name: "Partenaire", details: people.partner, onChange: people.onPartnerChange }]
      : []),
  ].filter(({ details }) => !field.onlyWith || (details[field.onlyWith] ?? 0) > 0)
  if (columns.length === 0) return null
  return (
    <div>
      <div className="flex items-center gap-1">
        <p className="text-sm font-semibold text-foreground">
          <AmountName id={field.id}>{field.label}</AmountName>
        </p>
        {field.info && <InfoTip term={field.label} text={field.info} />}
      </div>
      {field.help && <p className="mt-0.5 text-xs text-muted-foreground">{field.help}</p>}
      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-3">
        {columns.map(({ person, name, details, onChange }) => (
          <div key={name}>
            {people.partner && <p className="mb-1 text-xs font-medium text-foreground">{name}</p>}
            {field.options ? (
              <div className="flex flex-wrap gap-2" role="group" aria-label={`${field.label}, ${name}`}>
                {field.options.map(({ label, value }) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={details[field.id] === value}
                    onClick={() => onChange(field.id, value)}
                    className={cn(
                      "min-h-11 rounded-lg border px-6 text-sm font-semibold transition-colors",
                      details[field.id] === value
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:border-primary/30",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <AmountInput
                value={details[field.id]}
                onChange={(value) => onChange(field.id, value)}
                unit={field.unit ?? "€"}
                integer={field.unit === "titres"}
                isMissing={isMissing(field.id, person)}
                max={field.unit === "%" ? 100 : undefined}
                aria-label={`${field.label}, ${name}`}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
