import { AnswerList } from "@/components/results/answer-list"
import { TaxSteps, TaxPicture } from "@/components/results/tax-breakdown"
import { Fold } from "@/components/ui/fold"
import type { TaxReport } from "@/lib/fiscal/belgium/report-types"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { formatCents } from "@/lib/formatMoney"
import type { WizardAnswers } from "@/lib/wizard-store"

interface CalculationTabProps {
  simulationId: string
  answers: WizardAnswers
  result: TaxResult
  report: TaxReport
}

export function CalculationTab({ simulationId, answers, result, report }: CalculationTabProps) {
  return (
    <div className="space-y-8">
      <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">
        Comment on arrive à {formatCents(result.refundOrBalance)}
      </h2>
      <TaxPicture result={result} summary={report.summary} />
      <div className="divide-y divide-border border-y border-border">
        <Fold title="Voir chaque étape">
          <div className="pb-5">
            <TaxSteps result={result} />
          </div>
        </Fold>
        <Fold title="Voir et modifier mes réponses">
          <AnswerList answers={answers} simulationId={simulationId} />
        </Fold>
      </div>
    </div>
  )
}
