import { AdvantageSection } from "@/components/results/advantage-section"
import { OpportunityList } from "@/components/results/opportunity-list"
import { getAdvantageGroups } from "@/lib/advantage-groups"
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
  const taxYear = answers.taxYear ?? 0
  return (
    <div className="space-y-6">
      {savings.length > 0 && (
        <AdvantageSection kind="counted" group={getAdvantageGroups(report, savings, taxYear).counted}>
          <ul className="divide-y divide-border">
            {savings.map((item) => (
              <li key={item.id} className="flex items-baseline justify-between gap-4 py-4">
                <span>
                  <span className="font-semibold text-card-foreground">{item.title}</span>
                  <span className="block text-sm text-muted-foreground">
                    {isFromDocument(item.id, answers) ? "Lu dans vos documents" : "Ajouté par vos réponses"}.{" "}
                    {item.reason}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold whitespace-nowrap text-accent">
                  {formatCents(item.amount)}
                </span>
              </li>
            ))}
          </ul>
        </AdvantageSection>
      )}
      <OpportunityList report={report} taxYear={taxYear} simulationId={simulationId} />
    </div>
  )
}
