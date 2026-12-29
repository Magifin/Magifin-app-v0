import { labelOf } from "@/components/results/result-amount"
import type { Estimate } from "@/components/wizard/use-estimate"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { formatCents } from "@/lib/formatMoney"
import { getIncompleteItems } from "@/lib/optimisations"
import { cn } from "@/lib/utils"
import type { WizardAnswers } from "@/lib/wizard-store"

interface EstimateProps {
  answers: WizardAnswers
  /** How many questions still come before there is an amount */
  before: number
  estimate: Estimate
}

const questions = (n: number) => `Encore ${n} question${n > 1 ? "s" : ""}`

/** The name and the amount of a result, the same as on the result page */
export function describeResult(answers: WizardAnswers, { refundOrBalance: balance }: TaxResult) {
  const incomplete = getIncompleteItems(answers)
  const isWithheldMissing = incomplete.some(({ id }) => id === "tax_withheld")
  return {
    incomplete,
    label: labelOf(balance, isWithheldMissing),
    amount: formatCents(balance),
    isToPay: balance < 0 && !isWithheldMissing,
  }
}

/** Why there is no amount yet, although every main question was opened */
const explain = ({ mapping, error }: Estimate) =>
  error ??
  (mapping?.status === "unsupported"
    ? "Il pourrait être faux : Magifin ne calcule pas encore votre situation."
    : mapping?.status === "incomplete"
      ? "Indiquez vos revenus pour voir le montant."
      : "Calcul en cours...")

/** The result so far, next to the questions */
export function EstimateCard({ answers, before, estimate }: EstimateProps) {
  const { answer, isCurrent } = estimate
  const shown = before === 0 && answer ? describeResult(answers, answer.result) : null
  return (
    <section aria-live="polite" className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="text-sm font-medium text-muted-foreground">{shown ? shown.label : "Votre estimation"}</h2>
      {shown ? (
        <>
          <p
            aria-busy={!isCurrent}
            className={cn(
              "mt-1 font-[family-name:var(--font-heading)] text-3xl font-extrabold tracking-tight transition-opacity",
              shown.isToPay ? "text-amount-due" : "text-amount",
              !isCurrent && "opacity-50",
            )}
          >
            {shown.amount}
          </p>
          <p className="mt-3 text-sm text-muted-foreground">Le montant change à chaque réponse.</p>
        </>
      ) : (
        <>
          <p className="mt-1 font-[family-name:var(--font-heading)] text-xl font-bold text-card-foreground">
            {before > 0 ? questions(before) : estimate.mapping?.status === "unsupported" ? "Aucun montant" : "Presque prête"}
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            {before > 0 ? "Le montant s'affiche ici, puis change à chaque réponse." : explain(estimate)}
          </p>
        </>
      )}
    </section>
  )
}

/** The same on one line, above the buttons of a small screen */
export function EstimateLine({ answers, before, estimate }: EstimateProps) {
  const { answer, isCurrent } = estimate
  const shown = before === 0 && answer ? describeResult(answers, answer.result) : null
  if (!shown) {
    return (
      <p className="text-center text-sm text-muted-foreground">
        {before > 0 ? `${questions(before)} avant votre résultat` : estimate.mapping?.status === "unsupported" ? `Aucun montant. ${explain(estimate)}` : explain(estimate)}
      </p>
    )
  }
  return (
    <p className="flex items-baseline justify-between gap-3 text-sm text-muted-foreground">
      {shown.label}
      <strong
        className={cn(
          "shrink-0 font-[family-name:var(--font-heading)] text-lg font-bold",
          shown.isToPay ? "text-amount-due" : "text-amount",
          !isCurrent && "opacity-50",
        )}
      >
        {shown.amount}
      </strong>
    </p>
  )
}
