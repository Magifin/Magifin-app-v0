import Link from "next/link"
import type { WizardMapping } from "@/lib/fiscal/belgium/household/from-wizard"
import { isProvisionalTaxYear } from "@/lib/fiscal/tax-year"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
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
  /** The page has no other main title */
  isPageTitle?: boolean
}

function labelOf(balance: number, isWithheldMissing: boolean) {
  if (balance === 0) return "Rien à payer ni à récupérer"
  if (balance > 0) return "Votre remboursement estimé"
  return isWithheldMissing ? "Votre impôt estimé, avant déduction du précompte" : "Votre montant estimé à payer"
}

/** The outcome, always with what is still missing in it */
export function ResultAmount({ answers, result, mapping, simulationId, isPageTitle }: ResultAmountProps) {
  const { taxYear } = answers
  const balance = result.refundOrBalance
  const incomplete = getIncompleteItems(answers)
  const missingParts = getMissingParts(result)
  const isWithheldMissing = incomplete.some((item) => item.id === "tax_withheld")
  const isApproximate = mapping?.status === "ready" && mapping.approximate
  const Title = isPageTitle ? "h1" : "h2"

  return (
    <section>
      <Title className="font-[family-name:var(--font-heading)] text-lg font-semibold text-muted-foreground">
        {labelOf(balance, isWithheldMissing)}
        {isPageTitle && taxYear ? `, déclaration ${taxYear}` : ""}
      </Title>
      <p
        className={cn(
          "mt-1 font-[family-name:var(--font-heading)] text-5xl font-extrabold tracking-tight sm:text-6xl",
          balance < 0 && !isWithheldMissing ? "text-destructive" : "text-primary",
        )}
      >
        {formatCents(balance)}
      </p>

      {incomplete.length > 0 ? (
        <div className="mt-4 text-sm leading-relaxed">
          <p className="font-semibold text-foreground">
            Estimation, {incomplete.length} information{incomplete.length > 1 && "s"} manquante
            {incomplete.length > 1 && "s"}
          </p>
          <ul className="mt-1 space-y-1">
            {incomplete.map((item) => (
              <li key={item.id} className="text-muted-foreground">
                <span className="text-foreground">{item.label}.</span> {item.reason}{" "}
                <Link
                  href={buildResumeUrl(item.stepId, simulationId)}
                  aria-label={`Ajouter : ${item.label}`}
                  className="font-semibold whitespace-nowrap text-primary underline underline-offset-2"
                >
                  L&apos;ajouter
                </Link>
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
        <p className="mt-4 rounded-xl border border-border bg-muted/50 p-4 text-sm text-muted-foreground">
          <strong className="text-foreground">Résultat provisoire.</strong> Les règles définitives pour la déclaration{" "}
          {taxYear} (revenus de {taxYear! - 1}) ne sont pas encore publiées. Magifin les mettra à jour dès leur
          publication.
        </p>
      )}
      {missingParts.length > 0 && (
        <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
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
