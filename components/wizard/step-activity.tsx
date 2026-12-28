"use client"

import { useState, type ReactNode } from "react"
import { Briefcase } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { OptionalAmounts } from "@/components/wizard/optional-amounts"
import { PersonAmount, type PeopleProps } from "@/components/wizard/person-amounts"
import { PersonChoice } from "@/components/wizard/person-choice"
import { StepHeading } from "@/components/wizard/step-heading"
import {
  ACTIVITY_CHOICES,
  ACTIVITY_KINDS,
  ADVANCE_FIELDS,
  RARE_ACTIVITY_FIELDS,
  type ActivityKind,
  type PersonFieldId,
} from "@/lib/wizard/person-fields"
import { WorkExpenses } from "@/components/work-expenses/work-expenses"
import { YesNoChoice } from "@/components/wizard/yes-no-choice"
import { cn } from "@/lib/utils"
import { isExpenseField } from "@/lib/wizard/work-expenses"
import type { YesNo } from "@/lib/wizard-store"

interface StepActivityProps extends PeopleProps {
  /** A way to fill in the amounts from a document */
  document: ReactNode
  taxYear: number | null
  onClear: (ids: PersonFieldId[]) => void
  /** Asked here when self-employed is the main status. The amounts follow on the next page. */
  salary: { value: YesNo; onChange: (value: YesNo) => void } | null
}

export function StepActivity({ document, taxYear, onClear, salary, ...people }: StepActivityProps) {
  const [opened, setOpened] = useState<string[]>([])
  const kinds = ACTIVITY_KINDS.filter((kind) => people.partner || !kind.isHelper)
  const isOpen = ({ id, fields }: ActivityKind) =>
    opened.includes(id) || fields.some((f) => people.you[f.id] !== undefined || people.partner?.[f.id] !== undefined)

  const toggle = (kind: ActivityKind, open: boolean) => {
    setOpened(open ? [...opened, kind.id] : opened.filter((id) => id !== kind.id))
  }

  return (
    <div>
      <StepHeading
        hintTitle="Où trouver ces montants ?"
        hint="Prenez votre comptabilité de l'année, ou la fiche 281.20 de votre société."
        title="Votre activité d'indépendant"
        text="Cochez ce qui vous concerne, puis indiquez les montants de l'année, hors TVA."
        document={document}
      />

      <div className="mt-8 space-y-3">
        {kinds.map((kind) => {
          const open = isOpen(kind)
          return (
            <div
              key={kind.id}
              className={cn("rounded-xl border p-4", open ? "border-primary bg-primary/5" : "border-border bg-card")}
            >
              <label className="flex cursor-pointer items-start gap-3">
                <Checkbox
                  checked={open}
                  onCheckedChange={(on) => {
                    toggle(kind, on === true)
                    if (on !== true) onClear(kind.fields.map((field) => field.id))
                  }}
                  className="mt-0.5"
                />
                <span>
                  <span className="block text-sm font-semibold text-foreground">{kind.title}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{kind.text}</span>
                </span>
              </label>
              {open && (
                <div className="mt-5 space-y-6 pl-7">
                  {kind.fields.map((field) =>
                    isExpenseField(field.id) ? (
                      <WorkExpenses key={field.id} field={{ ...field, id: field.id }} {...people} />
                    ) : (
                      <PersonAmount key={field.id} field={field} {...people} />
                    ),
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="mt-10 space-y-3">
        <h3 className="text-sm font-semibold text-foreground">Votre situation d&apos;indépendant</h3>
        {ACTIVITY_CHOICES.map((field) => (
          <PersonChoice key={field.id} field={field} {...people} />
        ))}
      </div>

      <div className="mt-10">
        <h3 className="text-sm font-semibold text-foreground">Versements anticipés{taxYear ? ` en ${taxYear - 1}` : ""}</h3>
        <p className="mb-5 mt-1 text-xs text-muted-foreground">
          Les acomptes d&apos;impôt payés vous-même au SPF Finances. Laissez vide si vous n&apos;en avez pas fait. Ne
          comptez ni la TVA, ni vos cotisations sociales.
        </p>
        <div className="space-y-6">
          {ADVANCE_FIELDS.map((field) => (
            <PersonAmount key={field.id} field={field} {...people} />
          ))}
        </div>
      </div>

      <div className="mt-10">
        <OptionalAmounts groups={[{ title: "Plus rare", fields: RARE_ACTIVITY_FIELDS }]} {...people} />
      </div>

      {salary && (
        <div className="mt-10 border-t border-border pt-8">
          <h3 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">
            {people.partner ? "Avez-vous, vous ou votre partenaire," : "Avez-vous"} aussi reçu un salaire, une pension ou une
            allocation{taxYear ? ` en ${taxYear - 1}` : ""} ?
          </h3>
          <YesNoChoice
            {...salary}
            icon={Briefcase}
            yes="Les montants sont demandés à la page suivante"
            no="Uniquement des revenus d'indépendant"
          />
        </div>
      )}
    </div>
  )
}
