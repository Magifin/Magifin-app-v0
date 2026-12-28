"use client"

import { ArrowLeft, ArrowRight, Check, House, KeyRound, PiggyBank, TrendingUp, type LucideIcon } from "lucide-react"
import { MissingInformation } from "@/components/results/missing-information"
import { Button } from "@/components/ui/button"
import { describeResult } from "@/components/wizard/estimate"
import type { Estimate } from "@/components/wizard/use-estimate"
import { formatCents } from "@/lib/formatMoney"
import { cn } from "@/lib/utils"
import type { PageId, WizardAnswers } from "@/lib/wizard/answers"
import type { WizardPage } from "@/lib/wizard/pages"

const ICONS: Partial<Record<PageId, LucideIcon>> = {
  otherIncome: TrendingUp,
  expenses: PiggyBank,
  home: House,
  property: KeyRound,
}

interface FirstResultProps {
  answers: WizardAnswers
  estimate: Estimate
  /** The secondary questions, with the ones that are done */
  pages: (WizardPage & { isDone: boolean })[]
  onOpen: (stepId: string) => void
  onBack: () => void
  onNext: () => void
  onViewResults: () => void
}

/** After the main questions: the amount so far, and what can still change it */
export function FirstResult({ answers, estimate, pages, onOpen, onBack, onNext, onViewResults }: FirstResultProps) {
  const { answer, error } = estimate
  if (!answer) {
    return (
      <p role="status" className="py-20 text-center text-muted-foreground">
        {error ?? "Calcul en cours..."}
      </p>
    )
  }
  const { label, amount, isToPay, incomplete } = describeResult(answers, answer.result)
  const { fromAnswers, fromDocuments } = answer.report.summary
  const counted = fromAnswers + fromDocuments
  const left = pages.filter((page) => !page.isDone).length

  return (
    <>
      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-x-12 gap-y-5">
          <div>
            <h1 className="font-semibold text-card-foreground">Votre premier résultat</h1>
            <p
              className={cn(
                "mt-1 font-[family-name:var(--font-heading)] text-4xl font-extrabold tracking-tight sm:text-5xl",
                isToPay ? "text-foreground" : "text-amount",
              )}
            >
              {amount}
            </p>
            <p className="mt-2 text-muted-foreground">{label}, selon vos réponses.</p>
          </div>
          {counted >= 1 && (
            <div className="sm:text-right">
              <p className="text-sm text-muted-foreground">Avantages déjà comptés</p>
              <p className="mt-0.5 font-[family-name:var(--font-heading)] text-xl font-bold text-amount">
                {formatCents(counted)}
              </p>
            </div>
          )}
        </div>
        {incomplete.length > 0 && (
          <MissingInformation
            items={incomplete}
            renderAdd={({ stepId }, content) => (
              <button type="button" onClick={() => onOpen(stepId)}>
                {content}
              </button>
            )}
          />
        )}
      </section>

      <h2 className="mt-10 font-[family-name:var(--font-heading)] text-2xl font-bold text-balance text-foreground sm:text-3xl">
        {isToPay ? "Vérifions si vous pouvez payer moins" : "Vérifions si vous pouvez récupérer plus"}
      </h2>
      <p className="mt-2 text-muted-foreground">
        {left === 0
          ? "Vous avez répondu à toutes les questions secondaires."
          : `Il reste ${left} question${left > 1 ? "s secondaires. Vous pouvez en passer." : " secondaire. Vous pouvez la passer."}`}
      </p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {pages.map(({ id, name, text, stepIds, isDone }) => {
          const Icon = ICONS[id] ?? TrendingUp
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onOpen(stepIds[0])}
                className="flex w-full items-center gap-4 rounded-2xl border-2 border-border bg-card p-4 text-left transition-colors hover:border-primary/40"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-primary">
                  <Icon className="h-6 w-6" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-foreground">{name}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{text}</span>
                </span>
                {isDone ? (
                  <Check className="h-5 w-5 shrink-0 text-primary" aria-label="Déjà rempli" />
                ) : (
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                )}
              </button>
            </li>
          )
        })}
      </ul>
      <div className="mt-8 flex flex-wrap items-center gap-3 pb-12">
        {left > 0 && (
          <Button size="lg" onClick={onNext}>
            Continuer avec les questions secondaires
          </Button>
        )}
        <Button size="lg" variant={left > 0 ? "outline" : "default"} onClick={onViewResults}>
          Voir mes résultats maintenant
        </Button>
        <Button size="lg" variant="ghost" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Précédent
        </Button>
      </div>
    </>
  )
}
