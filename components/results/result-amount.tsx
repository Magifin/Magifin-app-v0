import Link from "next/link"
import { ArrowRight, CircleAlert, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { WizardMapping } from "@/lib/fiscal/belgium/household/from-wizard"
import { isProvisionalTaxYear } from "@/lib/fiscal/tax-year"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { describeSituation } from "@/lib/answer-summary"
import { formatCents } from "@/lib/formatMoney"
import { getIncompleteItems, getMissingParts } from "@/lib/optimisations"
import { buildResumeUrl } from "@/lib/resume-url"
import type { WizardAnswers } from "@/lib/wizard-store"
import { getSkippedSteps } from "@/lib/wizard/open-questions"
import { cn } from "@/lib/utils"

interface ResultAmountProps {
  answers: WizardAnswers
  result: TaxResult
  mapping: WizardMapping | null
  simulationId?: string
  /** The questions that were opened, for a draft that is not saved yet */
  completedStepIds?: string[]
  /** How many advantages of this declaration still have to be checked */
  toCheck: number
  /** The top of the first result: with the situation of the household, as the title of the page */
  isHero?: boolean
}

function labelOf(balance: number, isWithheldMissing: boolean) {
  if (balance === 0) return "Rien à payer ni à récupérer"
  if (balance > 0) return "Remboursement estimé"
  return isWithheldMissing ? "Impôt estimé, avant déduction du précompte" : "Montant estimé à payer"
}

/** The outcome, always with what is still missing in it */
export function ResultAmount({ answers, result, mapping, simulationId, completedStepIds, toCheck, isHero }: ResultAmountProps) {
  const { taxYear } = answers
  const balance = result.refundOrBalance
  const incomplete = getIncompleteItems(answers)
  const skipped = getSkippedSteps(answers, completedStepIds).filter(
    ({ id }) => !incomplete.some((item) => item.stepId === id),
  )
  const missingParts = getMissingParts(result)
  const isWithheldMissing = incomplete.some((item) => item.id === "tax_withheld")
  const isApproximate = mapping?.status === "ready" && mapping.approximate
  const label = labelOf(balance, isWithheldMissing)
  const isToPay = balance < 0 && !isWithheldMissing

  return (
    <section>
      {isHero ? (
        <>
          <ul aria-label="Votre situation" className="flex flex-wrap gap-2">
            {describeSituation(answers).map((text) => (
              <li key={text} className="rounded-full bg-muted px-3 py-1 text-sm font-medium text-foreground">
                {text}
              </li>
            ))}
          </ul>
          <h1 className="mt-6 font-[family-name:var(--font-heading)] text-2xl font-bold text-balance text-foreground sm:text-3xl">
            {label}
          </h1>
        </>
      ) : (
        <h2 className="font-[family-name:var(--font-heading)] text-lg font-semibold text-muted-foreground">{label}</h2>
      )}
      <p
        className={cn(
          "font-[family-name:var(--font-heading)] font-extrabold tracking-tight",
          "mt-1 text-5xl sm:text-6xl",
          isToPay ? "text-foreground" : "text-amount",
        )}
      >
        {formatCents(balance)}
      </p>
      {isToPay && (
        <p className="mt-3 max-w-md leading-relaxed text-foreground">
          C&apos;est une estimation de Magifin : vous n&apos;avez rien à payer ici. Le montant officiel sera sur votre
          avertissement-extrait de rôle, après l&apos;envoi de votre déclaration.
          {toCheck > 0 &&
            ` ${toCheck === 1 ? "Un avantage à vérifier peut" : `${toCheck} avantages à vérifier peuvent`} encore le réduire.`}
        </p>
      )}

      {incomplete.length > 0 ? (
        <div className="mt-6">
          <h3 className="flex items-center gap-2 font-semibold text-amber-800">
            <CircleAlert className="h-5 w-5 shrink-0 text-amber-600" aria-hidden />
            Estimation, {incomplete.length} information{incomplete.length > 1 && "s"} manquante
            {incomplete.length > 1 && "s"}
          </h3>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {incomplete.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">{item.label}</p>
                  <p className="text-sm text-muted-foreground">{item.reason}</p>
                </div>
                <Button asChild className="shrink-0">
                  <Link href={buildResumeUrl(item.stepId, simulationId)} aria-label={`Ajouter : ${item.label}`}>
                    <Plus className="h-4 w-4" aria-hidden />
                    Ajouter
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          Estimation basée sur vos réponses. Le montant réel peut varier.
        </p>
      )}

      {skipped.length > 0 && (
        <div className="mt-6">
          <h3 className="font-semibold text-foreground">
            {skipped.length === 1 ? "Une question passée" : `${skipped.length} questions passées`}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {skipped.length === 1 ? "Votre réponse peut" : "Vos réponses peuvent"} encore changer ce résultat.
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {skipped.map((step) => (
              <li key={step.id}>
                <Button variant="outline" size="sm" asChild>
                  <Link href={buildResumeUrl(step.id, simulationId)}>
                    {step.shortTitle}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {isApproximate && (
        <p className="mt-3 text-sm text-muted-foreground">
          Résultat approximatif, calculé à partir d&apos;une tranche de salaire. Indiquez votre salaire imposable pour un
          résultat plus précis.
        </p>
      )}
      {isProvisionalTaxYear(taxYear) && (
        <p className="mt-4 rounded-xl border border-border bg-muted/50 p-4 text-sm text-muted-foreground">
          <strong className="text-foreground">Résultat provisoire.</strong> Les règles définitives pour la déclaration{" "}
          {taxYear} (revenus de {taxYear! - 1}) ne sont pas encore publiées. Magifin les mettra à jour dès leur
          publication.
        </p>
      )}
      {missingParts.length > 0 && (
        <div className="mt-4 w-full max-w-xl rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
          <p className="text-sm font-semibold text-foreground">Pas encore compris dans ce calcul</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {missingParts.map((part) => (
              <li key={part}>{part}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
