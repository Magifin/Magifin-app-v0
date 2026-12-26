import { OpportunityList } from "@/components/results/opportunity-list"
import { Tag } from "@/components/results/tag"
import { Fold } from "@/components/ui/fold"
import type { TaxReport } from "@/lib/fiscal/belgium/report-types"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { formatCents } from "@/lib/formatMoney"
import { getSavings, isFromDocument } from "@/lib/optimisations"
import type { WizardAnswers } from "@/lib/wizard-store"

interface AdvantagesTabProps {
  answers: WizardAnswers
  result: TaxResult
  report: TaxReport
  simulationId: string
}

export function AdvantagesTab({ answers, result, report, simulationId }: AdvantagesTabProps) {
  const savings = getSavings(result)
  const total = savings.reduce((sum, item) => sum + item.amount, 0)
  return (
    <div className="space-y-10">
      <OpportunityList report={report} taxYear={answers.taxYear ?? 0} simulationId={simulationId} />
      {savings.length > 0 && (
        <Fold
          className="border-y border-border"
          title={
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              Vos avantages : {formatCents(total)}
              <Tag tone="counted">Compris dans le calcul</Tag>
            </span>
          }
        >
          <ul className="space-y-3 pb-5">
            {savings.map((item) => (
              <li key={item.id} className="flex items-baseline justify-between gap-4 text-sm">
                <span>
                  <span className="font-medium text-card-foreground">{item.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {isFromDocument(item.id, answers) ? "Lu dans vos documents" : "Ajouté par vos réponses"}.{" "}
                    {item.reason}
                  </span>
                </span>
                <span className="shrink-0 font-semibold whitespace-nowrap text-accent">{formatCents(item.amount)}</span>
              </li>
            ))}
          </ul>
        </Fold>
      )}
    </div>
  )
}
