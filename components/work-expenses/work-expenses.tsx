"use client"

import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AmountInput } from "@/components/wizard/amount-input"
import { InfoTip } from "@/components/wizard/info-tip"
import { ExpensesHelper, type HelperStep } from "@/components/work-expenses/expenses-helper"
import { changeAnswers, useExpenses, useTaxSaved } from "@/components/work-expenses/use-expenses"
import { formatAmount } from "@/lib/amount"
import { formatMoney } from "@/lib/formatMoney"
import { cn } from "@/lib/utils"
import { personField, type PersonDetails, type PersonField } from "@/lib/wizard/person-fields"
import {
  applyStandard,
  INCOME_OF,
  isCalculated,
  isExpenseComplete,
  type ExpenseFieldId,
  type ExpenseOwner,
} from "@/lib/wizard/work-expenses"

/** Whether this person has the income that these expenses belong to */
function hasIncomeFor(field: ExpenseFieldId, details: PersonDetails, other: PersonDetails | null) {
  if ((details[field] ?? 0) > 0) return true
  // The pay of a helping partner is with the one who pays it
  return ((field === "helperExpenses" ? other : details)?.[INCOME_OF[field]] ?? 0) > 0
}

interface WorkExpensesProps {
  field: PersonField & { id: ExpenseFieldId }
  you: PersonDetails
  partner: PersonDetails | null
  /** The card around it already has the name */
  isNamed?: boolean
  /** The box of the income is on the same page: shows there that it is needed first. Otherwise it is asked here. */
  onAskIncome?: (payer: ExpenseOwner) => void
}

/** The work expenses of each person: the standard amount counts, unless they add up their own */
export function WorkExpenses({ field, you, partner, isNamed = false, onAskIncome }: WorkExpensesProps) {
  const everyone: ExpenseOwner[] = partner ? ["you", "partner"] : ["you"]
  const withIncome = everyone.filter((owner) =>
    owner === "you" ? hasIncomeFor(field.id, you, partner) : hasIncomeFor(field.id, partner!, you),
  )
  const owners = withIncome.length ? withIncome : everyone
  return (
    <div>
      {!isNamed && (
        <div className="mb-2 flex items-center gap-1">
          <p className="text-sm font-semibold text-foreground">{field.label}</p>
          {field.info && <InfoTip term={field.label} text={field.info} />}
        </div>
      )}
      <div className="space-y-3">
        {owners.map((owner) => (
          <ExpensesOfPerson
            key={owner}
            owner={owner}
            field={field.id}
            name={partner ? (owner === "you" ? "Vous" : "Partenaire") : null}
            onAskIncome={onAskIncome}
          />
        ))}
      </div>
    </div>
  )
}

const countOf = (n: number) => `${n} dépense${n > 1 ? "s" : ""}`

interface ExpensesOfPersonProps {
  owner: ExpenseOwner
  field: ExpenseFieldId
  name: string | null
  onAskIncome?: (payer: ExpenseOwner) => void
}

function ExpensesOfPerson({ owner, field, name, onAskIncome }: ExpensesOfPersonProps) {
  const { answers, details, context, total, compare, standardRule, used = 0 } = useExpenses(owner, field)
  const [step, setStep] = useState<HelperStep | null>(null)
  const [isTyping, setIsTyping] = useState(false)
  const [asksIncome, setAsksIncome] = useState(false)

  const fromCalculation = isCalculated(answers, owner, field)
  const comparison = compare(used)
  const standard = comparison?.standard ?? 0
  // The pay of a helping partner is with the one who pays it
  const payer = field === "helperExpenses" ? (owner === "you" ? "partner" : "you") : owner
  const income = personField(INCOME_OF[field])
  /** The standard amount is a part of the income: without it there is nothing to compare with */
  const hasIncome = standard > 0 || (answers[payer][income.id] ?? 0) > 0
  const open = (next: HelperStep) => {
    if (hasIncome) return setStep(next)
    setAsksIncome(true)
    onAskIncome?.(payer)
  }
  const isUsed = used > 0 && comparison?.isBetter === true
  const saved = useTaxSaved(answers, owner, field, "answer", isUsed && step === null)
  const chosen = details.chosen.length
  const isStarted = chosen > 0 && !fromCalculation
  const isComplete = details.chosen.every((id) => isExpenseComplete(details, id, context))
  const showOwnTotal = isTyping || (used > 0 && !fromCalculation)

  const [title, text] = isUsed
    ? ["Vos frais réels remplacent le forfait", `Ils sont plus élevés que le forfait de ${formatMoney(standard)}. Gardez vos preuves.`]
    : used > 0 && comparison
      ? ["Le forfait reste plus avantageux", `Magifin garde le forfait de ${formatMoney(standard)}, sans preuve à fournir.`]
      : [
          "Le forfait est déjà compté pour vous",
          `L'administration retire ${standard > 0 ? formatMoney(standard) : (standardRule?.text ?? "un montant fixe")} sans preuve. Si vous avez dépensé plus pour travailler, vous pouvez payer moins d'impôt.`,
        ]

  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
      {name && <p className="mb-1 text-xs font-medium text-muted-foreground">{name}</p>}
      <h3 className="font-[family-name:var(--font-heading)] text-lg font-bold text-balance text-card-foreground">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>

      {fromCalculation && (
        <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-border pt-4">
          <p className="text-sm text-foreground">
            Vos frais réels
            <span className="block text-muted-foreground">{countOf(chosen)}</span>
          </p>
          <strong className="shrink-0 text-lg text-amount">{formatMoney(used)}</strong>
        </div>
      )}
      {isUsed && typeof saved === "number" && saved > 0 && (
        <p className="mt-3 text-sm font-semibold text-primary">Environ {formatMoney(saved)} d&apos;impôt en moins</p>
      )}
      {isStarted && (
        <p className="mt-3 text-sm text-foreground">
          {isComplete
            ? `Votre calcul : ${countOf(chosen)}, ${formatMoney(total)} de frais.`
            : `Votre calcul est commencé : ${countOf(chosen)}.`}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        {fromCalculation ? (
          <>
            <Button type="button" variant="outline" onClick={() => open("amounts")}>
              Modifier
            </Button>
            <button
              type="button"
              onClick={() => changeAnswers((all) => applyStandard(all, owner, field))}
              className="min-h-11 text-sm font-medium text-foreground underline-offset-4 hover:underline"
            >
              Revenir au forfait
            </button>
          </>
        ) : (
          <Button type="button" variant={showOwnTotal ? "outline" : "default"} onClick={() => open(isStarted ? "amounts" : "choose")}>
            {isStarted ? (isComplete ? "Modifier mon calcul" : "Continuer mon calcul") : "Calculer mes frais"}
          </Button>
        )}
        {!fromCalculation && (
          <button
            type="button"
            aria-expanded={showOwnTotal}
            onClick={() => setIsTyping(!isTyping)}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-foreground"
          >
            Je connais déjà mon total
            <ChevronDown className={showOwnTotal ? "h-4 w-4 rotate-180" : "h-4 w-4"} aria-hidden />
          </button>
        )}
      </div>

      {!fromCalculation && showOwnTotal && (
        <div className="mt-2">
          <p className="mb-2 text-sm text-muted-foreground">Vos frais déductibles de l&apos;année, sans les cotisations sociales.</p>
          <AmountInput
            value={used || undefined}
            onChange={(value) => {
              setIsTyping(true)
              changeAnswers((all) => ({ ...all, [owner]: { ...all[owner], [field]: value } }))
            }}
            aria-label={`Total de vos frais professionnels réels${name ? `, ${name}` : ""}`}
          />
          {used > 0 && comparison && !comparison.isBetter && comparison.repaid > 0 && (
            <p className="mt-2 text-sm text-muted-foreground">
              {`Avec les frais réels, les ${formatAmount(comparison.repaid)} € de trajets remboursés par votre employeur deviennent imposables.`}
            </p>
          )}
        </div>
      )}

      {asksIncome && (!hasIncome || !onAskIncome) && (
        <div className="mt-3">
          <p role={hasIncome ? undefined : "alert"} className={cn("text-sm font-medium", hasIncome ? "text-foreground" : "text-amber-800")}>
            {onAskIncome
              ? `Remplissez d'abord « ${income.label} », plus haut. Magifin en a besoin pour comparer.`
              : `Indiquez d'abord : ${income.label}`}
          </p>
          {!onAskIncome && (
            <div className="mt-2">
              <AmountInput
                value={answers[payer][income.id]}
                onChange={(value) => changeAnswers((all) => ({ ...all, [payer]: { ...all[payer], [income.id]: value } }))}
                isMissing={!hasIncome}
                aria-label={`${income.label}${name ? `, ${name}` : ""}`}
              />
              {income.help && <p className="mt-1.5 text-xs text-muted-foreground">{income.help}</p>}
            </div>
          )}
        </div>
      )}

      {step && <ExpensesHelper owner={owner} field={field} name={name} firstStep={step} onClose={() => setStep(null)} />}
    </section>
  )
}
