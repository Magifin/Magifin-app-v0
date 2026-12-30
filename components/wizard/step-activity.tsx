"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { ArrowDown, Briefcase, CircleAlert } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { Fold } from "@/components/ui/fold"
import { InfoTip } from "@/components/wizard/info-tip"
import { AskedAmount, type MissingAmount } from "@/components/wizard/missing-amounts"
import { OptionalAmounts } from "@/components/wizard/optional-amounts"
import { PersonAmount, type PeopleProps } from "@/components/wizard/person-amounts"
import { StepHeading } from "@/components/wizard/step-heading"
import { UncoveredCases, type UncoveredCasesProps } from "@/components/wizard/uncovered-cases"
import {
  ACTIVITY_CHOICES,
  ACTIVITY_KINDS,
  advanceFields,
  RARE_ACTIVITY_FIELDS,
  type ActivityKind,
  type PersonDetails,
  type PersonField,
  type PersonFieldId,
} from "@/lib/wizard/person-fields"
import { WorkExpenses } from "@/components/work-expenses/work-expenses"
import { YesNoChoice } from "@/components/wizard/yes-no-choice"
import { formatMoney } from "@/lib/formatMoney"
import { cn } from "@/lib/utils"
import { INCOME_OF, isExpenseField } from "@/lib/wizard/work-expenses"
import type { YesNo } from "@/lib/wizard-store"

/** Where the questionnaire sends someone who has not answered one of these questions yet */
export const KINDS_ID = "type-d-activite"
export const CASES_ID = "cas-particuliers"
export const SALARY_ID = "aussi-un-salaire"

/** The activities just ticked, still without an amount */
export interface TickedKinds {
  ids: string[]
  onChange: (ids: string[]) => void
  /** "Suivant" was pressed without choosing one */
  isAsked: boolean
}

interface StepActivityProps extends PeopleProps {
  ticked: TickedKinds
  /** A way to fill in the amounts from a document */
  document: ReactNode
  taxYear: number | null
  onClear: (ids: PersonFieldId[]) => void
  /** Situations that Magifin does not calculate yet. The rest of the page is left out for someone in one of them. */
  cases: UncoveredCasesProps
  /** Asked here when self-employed is the main status. The amounts follow on the next page. */
  salary: { value: YesNo; onChange: (value: YesNo) => void } | null
}

export function StepActivity({ document, taxYear, onClear, cases, salary, ticked, ...people }: StepActivityProps) {
  const opened = ticked.ids
  const kinds = ACTIVITY_KINDS.filter((kind) => people.partner || !kind.isHelper)
  const isOpen = ({ id, fields }: ActivityKind) =>
    opened.includes(id) || fields.some((f) => people.you[f.id] !== undefined || people.partner?.[f.id] !== undefined)

  const year = taxYear ? ` en ${taxYear - 1}` : ""
  const isFilled = ({ id }: PersonField) => (people.you[id] ?? people.partner?.[id]) !== undefined
  const advances = advanceFields(taxYear)
  const [isAdvancesOpen, setIsAdvancesOpen] = useState(false)
  const hasAdvances = isAdvancesOpen || advances.some(isFilled)
  // Only when the page opens: it should not close while someone unticks a line
  const [startsWithRare] = useState(() => RARE_ACTIVITY_FIELDS.some(isFilled))
  const toggleAdvances = (open: boolean) => {
    setIsAdvancesOpen(open)
    if (!open) onClear(advances.map(({ id }) => id))
  }

  /** The income that the calculation of the expenses needs first */
  const [asked, setAsked] = useState<{ id: PersonFieldId; person: "you" | "partner" } | null>(null)
  const isAnswered = asked !== null && ((people[asked.person]?.[asked.id] ?? 0) > 0)
  const askedAmount: MissingAmount | null = asked && !isAnswered ? { id: asked.id, people: [asked.person] } : null
  const boxes = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (asked) boxes.current?.querySelector<HTMLInputElement>(`[data-field="${asked.id}"] input[data-missing]`)?.focus()
  }, [asked])

  const toggle = (kind: ActivityKind, open: boolean) => {
    ticked.onChange(open ? [...opened, kind.id] : opened.filter((id) => id !== kind.id))
  }

  const isStopped = cases.options.some(({ id }) => cases.value?.includes(id))

  return (
    <div>
      <StepHeading
        hintTitle="Où trouver ces montants&nbsp;?"
        hint="Prenez votre comptabilité de l'année, ou la fiche 281.20 de votre société."
        title="Votre activité d'indépendant"
        text="Cochez ce qui vous concerne, puis indiquez les montants de l'année, hors TVA."
        document={document}
      />

      <div id={KINDS_ID} className="scroll-mt-6">
        <ActivitySection title="Votre type d'activité" isFirst>
          {ticked.isAsked && !kinds.some(isOpen) && (
            <p role="alert" className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-amber-800">
              <CircleAlert className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />
              Choisissez votre activité pour continuer
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {kinds.map((kind) => {
              const open = isOpen(kind)
              return (
                <label
                  key={kind.id}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors",
                    open ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/40",
                  )}
                >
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
                    {open && !isFilled(kind.fields[0]) && (
                      <span className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                        <ArrowDown className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        Indiquez vos montants plus bas
                      </span>
                    )}
                  </span>
                </label>
              )
            })}
          </div>
          <div ref={boxes}>
            {kinds.filter(isOpen).map((kind) => (
              <div key={kind.id} className="mt-4 rounded-xl border border-border bg-card p-4 sm:p-5">
                <h3 className="mb-5 text-sm font-semibold text-foreground">{kind.title}</h3>
                <div className="space-y-6">
                  <AskedAmount amount={askedAmount}>
                    {kind.fields.map(({ id, ...field }) =>
                      isExpenseField(id) ? (
                        <WorkExpenses
                          key={id}
                          field={{ ...field, id }}
                          {...people}
                          onAskIncome={(person) => setAsked({ id: INCOME_OF[id], person })}
                        />
                      ) : (
                        <div key={id} data-field={id}>
                          <PersonAmount field={{ ...field, id }} {...people} />
                          {id === "businessPurchases" && <SalesMinusPurchases {...people} />}
                        </div>
                      ),
                    )}
                  </AskedAmount>
                </div>
              </div>
            ))}
          </div>
        </ActivitySection>
      </div>

      <div id={CASES_ID} className="scroll-mt-6">
        <ActivitySection
          title="Êtes-vous aussi dans un de ces cas&nbsp;?"
          text="Magifin ne les calcule pas encore. Votre réponse vous évite un résultat faux."
        >
          <UncoveredCases {...cases} />
        </ActivitySection>
      </div>

      {!isStopped && (
        <>
          {salary && (
            <div id={SALARY_ID} className="scroll-mt-6">
              <ActivitySection
                title={`${people.partner ? "Avez-vous, vous ou votre partenaire," : "Avez-vous"} aussi reçu un salaire, une pension, du chômage ou des indemnités de mutuelle${year}\u00A0?`}
              >
                <YesNoChoice
                  {...salary}
                  icon={Briefcase}
                  yes="Les montants sont demandés à la page suivante"
                  no="Uniquement des revenus d'indépendant"
                />
              </ActivitySection>
            </div>
          )}

          <ActivitySection title="Votre situation d'indépendant" text="Cochez ce qui vous concerne.">
            <div className="divide-y divide-border/60 rounded-xl border border-border bg-card">
              {ACTIVITY_CHOICES.map((field) => (
                <PersonTicks key={field.id} field={field} {...people} />
              ))}
              <div className="p-4">
                <div className="flex items-center gap-2">
                  <label className="flex flex-1 cursor-pointer items-center gap-3">
                    <Checkbox checked={hasAdvances} onCheckedChange={(on) => toggleAdvances(on === true)} />
                    <span className="flex-1 text-sm text-foreground">Versements anticipés{year}</span>
                  </label>
                  <InfoTip
                    term="Versements anticipés"
                    text="Les acomptes d'impôt que vous avez payés vous-même au SPF Finances pendant l'année. Ne comptez ni la TVA, ni vos cotisations sociales."
                  />
                </div>
                {hasAdvances && (
                  <div className="mt-4 grid gap-x-6 gap-y-5 pl-7 sm:grid-cols-2">
                    {advances.map((field) => (
                      <PersonAmount key={field.id} field={field} {...people} />
                    ))}
                  </div>
                )}
              </div>
            </div>
            <Fold title="Cas plus rares" defaultOpen={startsWithRare} className="mt-4">
              <OptionalAmounts groups={[{ title: "", fields: RARE_ACTIVITY_FIELDS }]} {...people} />
            </Fold>
          </ActivitySection>
        </>
      )}
    </div>
  )
}

/** The amount that counts, once there is something to subtract */
function SalesMinusPurchases({ you, partner }: PeopleProps) {
  const lines = [
    { name: partner ? "Vous : ventes et prestations" : "Ventes et prestations", details: you },
    ...(partner ? [{ name: "Partenaire : ventes et prestations", details: partner }] : []),
  ].filter(({ details }) => (details.businessPurchases ?? 0) > 0 && (details.businessProfit ?? 0) > 0)
  return lines.map(({ name, details }) => (
    <p key={name} aria-live="polite" className="mt-3 text-sm text-foreground">
      {name} moins achats :{" "}
      <strong>{formatMoney((details.businessProfit ?? 0) - (details.businessPurchases ?? 0))}</strong>
    </p>
  ))
}

/** One part of this long page. All parts look the same, with a line between them. */
function ActivitySection({
  title,
  text,
  isFirst = false,
  children,
}: {
  title: string
  text?: string
  isFirst?: boolean
  children: ReactNode
}) {
  return (
    <section className={isFirst ? "mt-8" : "mt-10 border-t border-border pt-8"}>
      <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-balance text-foreground">{title}</h2>
      {text && <p className="mt-1 text-sm text-muted-foreground">{text}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

/** A line to tick, in the same style as the amounts below it. A couple ticks it for each person. */
function PersonTicks({ field, ...people }: PeopleProps & { field: PersonField }) {
  const tick = (details: PersonDetails, onChange: PeopleProps["onYouChange"], name: string) => (
    <Checkbox
      checked={Boolean(details[field.id])}
      onCheckedChange={(on) => onChange(field.id, on === true ? 1 : undefined)}
      aria-label={`${field.label}, ${name}`}
    />
  )
  return (
    <div className="p-4">
      <div className="flex items-center gap-2">
        {people.partner ? (
          <p className="flex-1 text-sm text-foreground">{field.label}</p>
        ) : (
          <label className="flex flex-1 cursor-pointer items-center gap-3">
            {tick(people.you, people.onYouChange, "Vous")}
            <span className="flex-1 text-sm text-foreground">{field.label}</span>
          </label>
        )}
        {field.info && <InfoTip term={field.label} text={field.info} />}
      </div>
      {people.partner && (
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
            {tick(people.you, people.onYouChange, "Vous")}
            Vous
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
            {tick(people.partner, people.onPartnerChange, "Partenaire")}
            Partenaire
          </label>
        </div>
      )}
    </div>
  )
}
