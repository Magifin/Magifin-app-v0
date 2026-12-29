import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { MissingInformation } from "@/components/results/missing-information"
import { InfoTip } from "@/components/wizard/info-tip"
import { Button } from "@/components/ui/button"
import type { WizardMapping } from "@/lib/fiscal/belgium/household/from-wizard"
import { isProvisionalTaxYear } from "@/lib/fiscal/tax-year"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { formatCents } from "@/lib/formatMoney"
import { getIncompleteItems, getMissingParts } from "@/lib/optimisations"
import { buildResumeUrl } from "@/lib/resume-url"
import type { WizardAnswers } from "@/lib/wizard-store"
import { isCouple } from "@/lib/wizard/answers"
import { isEstimatedSalary } from "@/lib/wizard/certificate"
import { getSkippedSteps } from "@/lib/wizard/open-questions"
import { cn } from "@/lib/utils"

interface ResultAmountProps {
  answers: WizardAnswers
  result: TaxResult
  mapping: WizardMapping | null
  simulationId?: string
  /** The questions that were opened, for a draft that is not saved yet */
  completedStepIds?: string[]
  /** The top of the first result: the title of the page */
  isHero?: boolean
}

export function labelOf(balance: number, isWithheldMissing: boolean) {
  if (balance === 0) return "Rien à payer ni à récupérer"
  if (balance > 0) return "Remboursement estimé"
  return isWithheldMissing ? "Impôt estimé, avant déduction du précompte" : "Montant estimé à payer"
}

/** The outcome, always with what is still missing in it */
export function ResultAmount({ answers, result, mapping, simulationId, completedStepIds, isHero }: ResultAmountProps) {
  const { taxYear } = answers
  const balance = result.refundOrBalance
  const incomplete = getIncompleteItems(answers)
  const skipped = getSkippedSteps(answers, completedStepIds).filter(
    ({ id }) => !incomplete.some((item) => item.stepId === id),
  )
  const missingParts = getMissingParts(result)
  const isWithheldMissing = incomplete.some((item) => item.id === "tax_withheld")
  const isApproximate = mapping?.status === "ready" && mapping.approximate
  const hasEstimatedSalary = isEstimatedSalary(answers, "you") || (isCouple(answers) && isEstimatedSalary(answers, "partner"))
  const label = labelOf(balance, isWithheldMissing)
  const isToPay = balance < 0 && !isWithheldMissing

  return (
    <section>
      {isHero ? (
        <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-balance text-foreground sm:text-3xl">
          {label}
        </h1>
      ) : (
        <h2 className="font-[family-name:var(--font-heading)] text-lg font-semibold text-muted-foreground">{label}</h2>
      )}
      <p
        className={cn(
          "font-[family-name:var(--font-heading)] font-extrabold tracking-tight",
          "mt-1 text-5xl sm:text-6xl",
          isToPay ? "text-amount-due" : "text-amount",
        )}
      >
        {formatCents(balance)}
      </p>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
        Estimation de Magifin, calculée avec les règles fiscales officielles. Vous recevrez le montant
        final avec votre{" "}
        <span className="whitespace-nowrap">
          AER.
          <span className="-my-2 inline-block align-middle">
            <InfoTip
              term="AER, avertissement-extrait de rôle"
              text="Le document officiel du SPF Finances avec le résultat final de votre impôt. Vous le recevez après l'envoi de votre déclaration. Il dit aussi quand et comment payer, ou quand vous êtes remboursé(e)."
            />
          </span>
        </span>
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        <Link href="/faq#cas-non-calcules" className="underline underline-offset-4 hover:text-foreground">
          Ce que Magifin ne calcule pas encore
        </Link>
      </p>

      {incomplete.length > 0 && (
        <MissingInformation
          items={incomplete}
          renderAdd={(item, content) => <Link href={buildResumeUrl(item.stepId, simulationId)}>{content}</Link>}
        />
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
      {hasEstimatedSalary && (
        <p className="mt-3 text-sm text-muted-foreground">
          Votre salaire est estimé avec votre fiche de paie. Ajoutez votre fiche annuelle 281.10 dès que vous la recevez :
          elle remplace cette estimation.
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
