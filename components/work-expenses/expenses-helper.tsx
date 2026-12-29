"use client"

import { useState } from "react"
import {
  Briefcase,
  Building2,
  Car,
  Ellipsis,
  Gift,
  GraduationCap,
  House,
  Laptop,
  Route,
  Shirt,
  Smartphone,
  Utensils,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { AmountInput } from "@/components/wizard/amount-input"
import { HELPER_HEADING as HEADING, HelperWindow } from "@/components/wizard/helper-window"
import { InfoTip } from "@/components/wizard/info-tip"
import { TopicCard } from "@/components/wizard/topic-card"
import { changeAnswers, useExpenses, useTaxSaved } from "@/components/work-expenses/use-expenses"
import { formatAmount } from "@/lib/amount"
import { formatMoney } from "@/lib/formatMoney"
import { cn } from "@/lib/utils"
import { personField } from "@/lib/wizard/person-fields"
import {
  applyExpenses,
  applyStandard,
  changeExpenses,
  describeExpense,
  EXPENSES,
  expensesFor,
  INCOME_OF,
  isExpenseComplete,
  type Comparison,
  type ExpenseDetails,
  type ExpenseFieldId,
  type ExpenseId,
  type ExpenseOwner,
} from "@/lib/wizard/work-expenses"

const ICONS: Record<ExpenseId, LucideIcon> = {
  trip: Route,
  car: Car,
  office: House,
  phone: Smartphone,
  gear: Laptop,
  food: Utensils,
  gift: Gift,
  rent: Building2,
  pros: Briefcase,
  learn: GraduationCap,
  wear: Shirt,
  more: Ellipsis,
}

const STEPS = [
  { id: "choose", label: "Vos dépenses" },
  { id: "amounts", label: "Vos montants" },
  { id: "compare", label: "Comparaison" },
] as const
export type HelperStep = (typeof STEPS)[number]["id"]

interface ExpensesHelperProps {
  owner: ExpenseOwner
  field: ExpenseFieldId
  /** Whose expenses, for a couple */
  name: string | null
  firstStep: HelperStep
  onClose: () => void
}

/** Adds up the work expenses in three steps. Every answer is kept at once, so it can be closed at any time. */
export function ExpensesHelper({ owner, field, name, firstStep, onClose }: ExpensesHelperProps) {
  const { answers, details, context, total, compare, standardRule } = useExpenses(owner, field)
  const [step, setStep] = useState<HelperStep>(firstStep)
  /** Asked for the next step: from then on, what is missing is shown */
  const [isChecked, setIsChecked] = useState(false)

  const comparison = compare(total)
  /** Without the income there is no standard amount, so nothing to compare with */
  const hasIncome = (comparison?.standard ?? 0) > 0
  const [asksIncome, setAsksIncome] = useState(false)
  const payer = field === "helperExpenses" ? (owner === "you" ? "partner" : "you") : owner
  const income = personField(INCOME_OF[field])
  const saved = useTaxSaved(answers, owner, field, "calculation", step === "compare" && hasIncome && comparison?.isBetter === true)
  const available = expensesFor(context)
  const chosen = available.filter((id) => details.chosen.includes(id))
  const unfinished = chosen.filter((id) => !isExpenseComplete(details, id, context))
  const incomeYear = context.taxYear - 1

  const change = (update: (details: ExpenseDetails) => ExpenseDetails) =>
    changeAnswers((all) => changeExpenses(all, owner, field, update))
  const toggle = (id: ExpenseId) =>
    change((all) => ({
      ...all,
      chosen: all.chosen.includes(id) ? all.chosen.filter((other) => other !== id) : [...all.chosen, id],
    }))
  const setValue = (id: ExpenseId, key: string, value: number | string | undefined) =>
    change((all) => {
      const values = { ...all.values[id] }
      if (value === undefined) delete values[key]
      else values[key] = value
      return { ...all, values: { ...all.values, [id]: values } }
    })

  const goTo = (next: HelperStep) => {
    const isBlocked = (next !== "choose" && !chosen.length) || (next === "compare" && unfinished.length > 0)
    setIsChecked(isBlocked)
    if (isBlocked) return
    // Stays on the page while it is typed
    setAsksIncome(next === "compare" && !hasIncome)
    setStep(next)
  }
  const goBack = () => (step === "choose" ? onClose() : goTo(step === "compare" ? "amounts" : "choose"))
  const finish = (update: typeof applyExpenses) => {
    changeAnswers((all) => update(all, owner, field))
    onClose()
  }

  const warning = !isChecked
    ? null
    : !chosen.length
      ? "Choisissez au moins une dépense."
      : step === "amounts" && unfinished.length
        ? `Complétez ou retirez : ${unfinished.map((id) => EXPENSES[id].label).join(", ")}.`
        : step === "compare" && !hasIncome
          ? "Indiquez votre revenu pour comparer."
          : null

  return (
    <HelperWindow
      title="Vos frais professionnels"
      name={name}
      steps={STEPS.map(({ label }) => label)}
      stepIndex={STEPS.findIndex(({ id }) => id === step)}
      aside={
        step === "amounts" &&
        comparison && <Counter total={total} comparison={comparison} max={standardRule?.max ?? 0} />
      }
      summary={step === "amounts" ? { label: "Frais comptés", amount: formatMoney(total) } : undefined}
      warning={warning}
      nextLabel={
        step === "choose"
          ? "Suivant"
          : step === "amounts"
            ? "Comparer"
            : hasIncome && !comparison?.isBetter
              ? "Garder le forfait"
              : "Utiliser mes frais réels"
      }
      onNext={() => {
        if (step !== "compare") goTo(step === "choose" ? "amounts" : "compare")
        else if (!hasIncome) setIsChecked(true)
        else finish(comparison?.isBetter ? applyExpenses : applyStandard)
      }}
      onBack={goBack}
      onClose={onClose}
    >
      {step === "choose" && (
        <>
          <div>
            <h2 className={cn(HEADING, "text-2xl sm:text-3xl")}>
              {`${name === "Partenaire" ? "Qu'a payé votre partenaire" : "Qu'avez-vous payé"} pour travailler en ${incomeYear}\u00A0?`}
            </h2>
            <p className="mt-2 text-muted-foreground">Choisissez tout ce qui s&apos;applique.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {available.map((id) => (
              <TopicCard
                key={id}
                icon={ICONS[id]}
                label={EXPENSES[id].label}
                description={EXPENSES[id].description}
                isOn={details.chosen.includes(id)}
                onToggle={() => toggle(id)}
              />
            ))}
          </div>
        </>
      )}

      {step === "amounts" && (
        <>
          <div>
            <h2 className={cn(HEADING, "text-2xl sm:text-3xl")}>{`Combien en ${incomeYear}\u00A0?`}</h2>
            <p className="mt-2 text-muted-foreground">
              Indiquez les montants totaux{context.isEmployee ? "" : ", hors TVA si vous la récupérez"}. Magifin
              calcule la partie déductible.
            </p>
          </div>
          {chosen.map((id) => (
            <ExpenseSection
              key={id}
              id={id}
              details={details}
              context={context}
              isChecked={isChecked}
              onChange={(key, value) => setValue(id, key, value)}
              onRemove={() => toggle(id)}
            />
          ))}
          <Button type="button" variant="outline" onClick={() => goTo("choose")}>
            Ajouter une autre dépense
          </Button>
        </>
      )}

      {step === "compare" && comparison && (
        <>
          {asksIncome && standardRule && (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
              <h2 className={cn(HEADING, hasIncome ? "text-lg" : "text-2xl sm:text-3xl")}>
                {hasIncome ? "Votre revenu" : "Il manque votre revenu pour comparer"}
              </h2>
              <p className="mt-2 text-muted-foreground">{`Le forfait vaut ${standardRule.text}.`}</p>
              <p className={cn("mb-1.5 mt-5 text-sm font-medium", hasIncome ? "text-foreground" : "text-amber-800")}>
                {income.label}
              </p>
              <AmountInput
                value={answers[payer][income.id]}
                onChange={(value) =>
                  changeAnswers((all) => ({ ...all, [payer]: { ...all[payer], [income.id]: value } }))
                }
                isMissing={!hasIncome}
                aria-label={income.label}
              />
              {income.help && <p className="mt-2 text-sm text-muted-foreground">{income.help}</p>}
            </section>
          )}
          {hasIncome && (
            <section className="space-y-6 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
              <Verdict comparison={comparison} saved={saved} />
              <Bars comparison={comparison} />
            </section>
          )}
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
            <h3 className={cn(HEADING, "text-lg")}>Ce qui est compté</h3>
            <ul className="mt-3 divide-y divide-border">
              {chosen.map((id) => {
                const counted = describeExpense(details, id, context).counted
                return (
                  counted && (
                    <Line key={id} label={EXPENSES[id].label} how={counted.how} amount={formatMoney(counted.amount)} />
                  )
                )
              })}
              {comparison.helperPaid > 0 && (
                <Line
                  label="Rémunération du conjoint aidant"
                  how="Indiquée dans vos réponses"
                  amount={formatMoney(comparison.helperPaid)}
                />
              )}
              {comparison.repaid > 0 && (
                <Line
                  label="Trajets remboursés par votre employeur"
                  how="Imposables avec les frais réels"
                  amount={`− ${formatMoney(comparison.repaid)}`}
                />
              )}
            </ul>
          </section>
          {hasIncome && comparison.isBetter && <Proofs chosen={chosen} />}
        </>
      )}
    </HelperWindow>
  )
}

interface ExpenseSectionProps {
  id: ExpenseId
  details: ExpenseDetails
  context: Parameters<typeof describeExpense>[2]
  isChecked: boolean
  onChange: (key: string, value: number | string | undefined) => void
  onRemove: () => void
}

/** The amounts of one expense, and what counts of it */
function ExpenseSection({ id, details, context, isChecked, onChange, onRemove }: ExpenseSectionProps) {
  const Icon = ICONS[id]
  const { label, info } = EXPENSES[id]
  const { choices, amounts, choice, values, counted } = describeExpense(details, id, context)
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-primary">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <h3 className={cn(HEADING, "min-w-0 text-lg")}>{label}</h3>
        <InfoTip term={`${label} : ce qui compte`} text={info(context)} />
        <button
          type="button"
          aria-label={`Retirer : ${label}`}
          onClick={onRemove}
          className="ml-auto min-h-11 shrink-0 text-sm font-medium text-foreground underline-offset-4 hover:underline"
        >
          Retirer
        </button>
      </div>
      <div className="mt-4 space-y-5">
        {choices.map(({ id: key, question, options }) => {
          const isMissing = isChecked && choice(key) === undefined
          return (
            <div key={key} role="group" aria-label={question}>
              <p className={cn("text-sm font-medium", isMissing ? "text-amber-800" : "text-foreground")}>{question}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {options.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={choice(key) === option.value}
                    onClick={() => onChange(key, option.value)}
                    className={cn(
                      "min-h-11 rounded-lg border px-4 text-sm font-semibold transition-colors",
                      choice(key) === option.value
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:border-primary/40",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
        <div className="grid items-start gap-x-6 gap-y-4 sm:grid-cols-2">
          {amounts.map(({ id: key, label: name, unit, isOptional, max, help, unusualAbove }) => {
            const value = values[key]
            return (
              <div key={key}>
                <p className="mb-1.5 text-sm font-medium text-foreground">
                  {name}
                  {isOptional && <span className="font-normal text-muted-foreground"> (facultatif)</span>}
                </p>
                <AmountInput
                  value={typeof value === "number" ? value : undefined}
                  onChange={(typed) => onChange(key, typed)}
                  unit={unit}
                  max={max}
                  isMissing={isChecked && !isOptional && !(typeof value === "number" && value > 0)}
                  aria-label={`${label}, ${name}`}
                />
                {help && <p className="mt-1.5 text-xs text-muted-foreground">{help}</p>}
                {unusualAbove !== undefined && typeof value === "number" && value > unusualAbove && (
                  <p className="mt-1.5 text-xs font-medium text-amber-800">
                    {`${formatAmount(value)} ${unit} par trajet : vérifiez ce nombre.`}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <p className="mt-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-border pt-4 text-sm">
        {counted ? (
          <>
            <span className="text-muted-foreground">{counted.how}</span>
            <strong className="text-lg text-amount">{formatMoney(counted.amount)}</strong>
          </>
        ) : (
          <span className="font-semibold text-amber-800">À compléter</span>
        )}
      </p>
    </section>
  )
}

/** The total so far, and where the standard amount is */
function Counter({ total, comparison, max }: { total: number; comparison: Comparison; max: number }) {
  const { standard, net, repaid, helperPaid, isBetter } = comparison
  const shown = Math.max(0, net)
  const scale = Math.max(standard * 1.35, shown * 1.1, 1)
  return (
    <section aria-live="polite" className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h3 className="text-sm font-medium text-muted-foreground">Vos frais comptés</h3>
      <p className="mt-1 font-[family-name:var(--font-heading)] text-3xl font-extrabold tracking-tight text-amount">
        {formatMoney(total)}
      </p>
      {helperPaid > 0 && (
        <p className="mt-1 text-sm text-muted-foreground">plus {formatMoney(helperPaid)} pour le conjoint aidant</p>
      )}
      {repaid > 0 && <p className="mt-1 text-sm text-muted-foreground">moins {formatMoney(repaid)} déjà remboursés</p>}
      {standard > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-sm font-medium text-foreground">Forfait : {formatMoney(standard)}</p>
          <div className="relative h-3 rounded-full bg-border">
            <span
              className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] motion-reduce:transition-none"
              style={{ width: `${(shown / scale) * 100}%` }}
            />
            <span className="absolute -inset-y-1.5 w-0.5 bg-foreground" style={{ left: `${(standard / scale) * 100}%` }} />
          </div>
        </div>
      )}
      <p className="mt-4 text-sm text-foreground">
        {standard === 0
          ? `Le forfait va jusqu'à ${formatMoney(max)}. Vous pourrez comparer à l'étape suivante.`
          : isBetter
          ? `${formatMoney(net - standard)} de plus que le forfait.`
          : total > 0
            ? `Encore ${formatMoney(standard - net)} pour dépasser le forfait.`
            : "Sans rien faire, vous avez déjà droit au forfait."}
      </p>
    </section>
  )
}

function Verdict({ comparison, saved }: { comparison: Comparison; saved: number | null | undefined }) {
  const { isBetter, standard, net } = comparison
  if (!isBetter) {
    return (
      <div>
        <h2 className={cn(HEADING, "text-2xl sm:text-3xl")}>Gardez le forfait</h2>
        <p className="mt-2 text-muted-foreground">
          {`Il manque ${formatMoney(standard - net)} de frais pour le dépasser. Magifin garde le forfait, sans preuve à fournir.`}
        </p>
      </div>
    )
  }
  return (
    <div aria-live="polite">
      <h2 className={cn(HEADING, "text-2xl sm:text-3xl")}>Vos frais réels sont plus avantageux</h2>
      {saved === undefined ? (
        <p className="mt-2 text-muted-foreground">Calcul de votre gain...</p>
      ) : saved === null ? (
        <p className="mt-2 text-muted-foreground">
          Votre gain d&apos;impôt s&apos;affichera quand les questions principales seront remplies.
        </p>
      ) : Math.round(saved) === 0 ? (
        <p className="mt-2 text-muted-foreground">Votre impôt ne change pas cette année avec vos autres réponses.</p>
      ) : (
        <>
          <p className="mt-2 font-[family-name:var(--font-heading)] text-4xl font-extrabold tracking-tight text-amount sm:text-5xl">
            {formatMoney(saved)}
          </p>
          <p className="mt-1 text-foreground">d&apos;impôt en moins, environ</p>
        </>
      )}
    </div>
  )
}

function Bars({ comparison: { standard, net, repaid, isBetter } }: { comparison: Comparison }) {
  const real = Math.max(0, net)
  const scale = Math.max(standard, real, 1)
  const bars = [
    { name: "Forfait légal", amount: standard, isBest: !isBetter },
    { name: `Vos frais réels${repaid > 0 ? ", moins le remboursement" : ""}`, amount: real, isBest: isBetter },
  ]
  return (
    <div className="space-y-4">
      {bars.map(({ name, amount, isBest }) => (
        <div key={name}>
          <p className={cn("flex justify-between gap-4 text-sm text-foreground", isBest && "font-semibold")}>
            {name}
            <span className="shrink-0">{formatMoney(amount)}</span>
          </p>
          <span
            aria-hidden
            className={cn("mt-1.5 block h-4 min-w-1 rounded-md", isBest ? "bg-primary" : "bg-primary/25")}
            style={{ width: `${(amount / scale) * 100}%` }}
          />
        </div>
      ))}
    </div>
  )
}

const Line = ({ label, how, amount }: { label: string; how: string; amount: string }) => (
  <li className="flex items-baseline justify-between gap-4 py-3">
    <span className="min-w-0 text-foreground">
      {label}
      <span className="block text-sm text-muted-foreground">{how}</span>
    </span>
    <strong className="shrink-0">{amount}</strong>
  </li>
)

function Proofs({ chosen }: { chosen: ExpenseId[] }) {
  const proofs = [
    "Factures, tickets et preuves de paiement",
    (chosen.includes("car") || chosen.includes("trip")) && "Vos kilomètres : agenda ou relevé",
    chosen.includes("office") && "Un plan ou une photo du bureau",
  ].filter((proof) => typeof proof === "string")
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
      <h3 className={cn(HEADING, "text-lg")}>Gardez vos preuves</h3>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-foreground marker:text-primary">
        {proofs.map((proof) => (
          <li key={proof}>{proof}</li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted-foreground">
        L&apos;administration peut les demander. Rien n&apos;est à envoyer avec la déclaration.
      </p>
    </section>
  )
}
