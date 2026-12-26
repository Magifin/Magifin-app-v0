import { KeyNumbers, PaidBar, TaxSteps } from "@/components/results/tax-breakdown"
import { Fold } from "@/components/ui/fold"
import type { TaxReport } from "@/lib/fiscal/belgium/report-types"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { formatCents } from "@/lib/formatMoney"

export function CalculationTab({ result, report }: { result: TaxResult; report: TaxReport }) {
  return (
    <div className="space-y-8">
      <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">
        Comment on arrive à {formatCents(result.refundOrBalance)}
      </h2>
      <KeyNumbers result={result} summary={report.summary} />
      <PaidBar result={result} />
      <Fold title="Voir chaque étape" className="border-y border-border">
        <div className="pb-5">
          <TaxSteps result={result} />
        </div>
      </Fold>
    </div>
  )
}
