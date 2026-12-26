import Link from "next/link"
import { Calendar, CircleAlert, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { WizardMapping } from "@/lib/fiscal/belgium/household/from-wizard"
import { isProvisionalTaxYear } from "@/lib/fiscal/tax-year"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { formatDeclarationYear } from "@/lib/format-declaration-year"
import { formatCents } from "@/lib/formatMoney"
import { getIncompleteItems, getMissingParts } from "@/lib/optimisations"
import { buildResumeUrl } from "@/lib/resume-url"
import type { WizardAnswers } from "@/lib/wizard-store"
import { cn } from "@/lib/utils"

interface ResultAmountProps {
  answers: WizardAnswers
  result: TaxResult
  mapping: WizardMapping | null
  simulationId?: string
  /** The top of the first result: centred, with its own title */
  isHero?: boolean
}

function labelOf(balance: number, isWithheldMissing: boolean) {
  if (balance === 0) return "Rien à payer ni à récupérer"
  if (balance > 0) return "Remboursement estimé"
  return isWithheldMissing ? "Impôt estimé, avant déduction du précompte" : "Montant estimé à payer"
}

/** The outcome, always with what is still missing in it */
export function ResultAmount({ answers, result, mapping, simulationId, isHero }: ResultAmountProps) {
  const { taxYear } = answers
  const balance = result.refundOrBalance
  const incomplete = getIncompleteItems(answers)
  const missingParts = getMissingParts(result)
  const isWithheldMissing = incomplete.some((item) => item.id === "tax_withheld")
  const isApproximate = mapping?.status === "ready" && mapping.approximate
  const label = labelOf(balance, isWithheldMissing)
  const isToPay = balance < 0 && !isWithheldMissing

  return (
    <section className={cn(isHero && "flex flex-col items-center text-center")}>
      {isHero ? (
        <>
          <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
            Votre situation analysée
          </p>
          {taxYear && (
            <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4" aria-hidden />
              {formatDeclarationYear(taxYear - 1)}
            </p>
          )}
          <p className="mt-8 text-sm font-semibold tracking-widest text-accent uppercase">Votre estimation fiscale</p>
          <h1 className="mt-3 font-[family-name:var(--font-heading)] text-3xl font-bold text-balance text-foreground sm:text-4xl">
            {label}
          </h1>
        </>
      ) : (
        <h2 className="font-[family-name:var(--font-heading)] text-lg font-semibold text-muted-foreground">{label}</h2>
      )}
      <p
        className={cn(
          "font-[family-name:var(--font-heading)] font-extrabold tracking-tight",
          isHero ? "mt-6 text-5xl sm:text-7xl" : "mt-1 text-5xl sm:text-6xl",
          isToPay ? "text-destructive" : "text-primary",
        )}
      >
        {formatCents(balance)}
      </p>

      {incomplete.length > 0 ? (
        <div className="mt-6 w-full max-w-2xl rounded-2xl border border-destructive/25 bg-destructive/5 p-4 text-left sm:p-5">
          <p className="flex items-center gap-2 font-semibold text-foreground">
            <CircleAlert className="h-5 w-5 shrink-0 text-destructive" aria-hidden />
            Estimation, {incomplete.length} information{incomplete.length > 1 && "s"} manquante
            {incomplete.length > 1 && "s"}
          </p>
          <ul className="mt-3 divide-y divide-destructive/15 text-sm leading-relaxed">
            {incomplete.map((item) => (
              <li
                key={item.id}
                className="flex flex-col items-start gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
              >
                <span>
                  <span className="block font-medium text-foreground">{item.label}</span>
                  <span className="text-muted-foreground">{item.reason}</span>
                </span>
                <Button size="sm" className="shrink-0" asChild>
                  <Link href={buildResumeUrl(item.stepId, simulationId)} aria-label={`Ajouter : ${item.label}`}>
                    <Plus className="mr-1 h-4 w-4" aria-hidden />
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

      {isApproximate && (
        <p className="mt-3 text-sm text-muted-foreground">
          Résultat approximatif, calculé à partir d&apos;une tranche de salaire. Indiquez votre salaire imposable pour un
          résultat plus précis.
        </p>
      )}
      {isProvisionalTaxYear(taxYear) && (
        <p className="mt-4 max-w-xl rounded-xl border border-border bg-muted/50 p-4 text-left text-sm text-muted-foreground">
          <strong className="text-foreground">Résultat provisoire.</strong> Les règles définitives pour la déclaration{" "}
          {taxYear} (revenus de {taxYear! - 1}) ne sont pas encore publiées. Magifin les mettra à jour dès leur
          publication.
        </p>
      )}
      {missingParts.length > 0 && (
        <div className="mt-4 w-full max-w-xl rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-left">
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
