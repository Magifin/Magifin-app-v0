"use client"

import { AmountInput } from "@/components/wizard/amount-input"
import { InfoTip } from "@/components/wizard/info-tip"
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
  const columns = [
    { name: "Vous", details: people.you, onChange: people.onYouChange },
    ...(people.partner
      ? [{ name: "Partenaire", details: people.partner, onChange: people.onPartnerChange }]
      : []),
  ].filter(({ details }) => !field.onlyWith || (details[field.onlyWith] ?? 0) > 0)
  if (columns.length === 0) return null
  return (
    <div>
      <div className="flex items-center gap-1">
        <p className="text-sm font-semibold text-foreground">{field.label}</p>
        {field.info && <InfoTip term={field.label} text={field.info} />}
      </div>
      {field.help && <p className="mt-0.5 text-xs text-muted-foreground">{field.help}</p>}
      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-3">
        {columns.map(({ name, details, onChange }) => (
          <div key={name}>
            {people.partner && <p className="mb-1 text-xs font-medium text-foreground">{name}</p>}
            {field.isYesNo ? (
              <div className="flex gap-2" role="group" aria-label={`${field.label}, ${name}`}>
                {[
                  { answer: "Oui", choice: 1 },
                  { answer: "Non", choice: 0 },
                ].map(({ answer, choice }) => (
                  <button
                    key={answer}
                    type="button"
                    aria-pressed={details[field.id] === choice}
                    onClick={() => onChange(field.id, choice)}
                    className={cn(
                      "min-h-11 rounded-lg border px-6 text-sm font-semibold text-foreground transition-colors",
                      details[field.id] === choice
                        ? "border-primary bg-primary/10"
                        : "border-border bg-card hover:border-primary/30",
                    )}
                  >
                    {answer}
                  </button>
                ))}
              </div>
            ) : (
              <AmountInput
                value={details[field.id]}
                onChange={(value) => onChange(field.id, value)}
                unit={field.unit ?? "€"}
                integer={field.unit === "titres"}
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
