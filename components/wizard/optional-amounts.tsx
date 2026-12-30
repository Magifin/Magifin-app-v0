"use client"

import { useState } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { InfoTip } from "@/components/wizard/info-tip"
import { PersonAmount, type PeopleProps } from "@/components/wizard/person-amounts"
import { useKeptAmounts, type KeptAmounts } from "@/components/wizard/use-kept-amounts"
import type { FieldGroup, PersonFieldId } from "@/lib/wizard/person-fields"

interface OptionalAmountsProps extends PeopleProps {
  groups: FieldGroup[]
  /** Of a page that closes these amounts itself too */
  kept?: KeptAmounts
}

/** A list to tick: the amount is only asked for what applies */
export function OptionalAmounts({ groups, kept: shared, ...people }: OptionalAmountsProps) {
  const isFilled = (id: PersonFieldId) => (people.you[id] ?? people.partner?.[id]) !== undefined
  const own = useKeptAmounts()
  const kept = shared ?? own
  const [opened, setOpened] = useState<PersonFieldId[]>([])

  // A field stays open while its amount is being cleared or retyped
  const keepOpen = (change: PeopleProps["onYouChange"]): PeopleProps["onYouChange"] => (id, value) => {
    if (!opened.includes(id)) setOpened([...opened, id])
    change(id, value)
  }

  const toggle = (id: PersonFieldId, open: boolean) => {
    setOpened(open ? [...opened, id] : opened.filter((other) => other !== id))
    if (open) kept.reopen([id])
    else kept.close([id])
  }

  return (
    <div className="space-y-8">
      {groups.map((group) => (
        <fieldset key={group.title}>
          {group.title && <legend className="mb-3 text-sm font-semibold text-foreground">{group.title}</legend>}
          <div className="divide-y divide-border/60 rounded-xl border border-border bg-card">
            {group.fields.map((field) => {
              const open = opened.includes(field.id) || isFilled(field.id)
              return (
                <div key={field.id} className="p-4">
                  <div className="flex items-center gap-2">
                    <label className="flex flex-1 cursor-pointer items-center gap-3">
                      <Checkbox checked={open} onCheckedChange={(on) => toggle(field.id, on === true)} />
                      <span className="flex-1 text-sm text-foreground">{field.label}</span>
                    </label>
                    {field.info && <InfoTip term={field.label} text={field.info} />}
                  </div>
                  {open && (
                    <div className="mt-3 pl-7">
                      <PersonAmount
                        {...people}
                        onYouChange={keepOpen(people.onYouChange)}
                        onPartnerChange={keepOpen(people.onPartnerChange)}
                        field={{ ...field, info: undefined, label: field.unit === "%" ? "Taux" : "Montant de l'année" }}
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </fieldset>
      ))}
    </div>
  )
}
