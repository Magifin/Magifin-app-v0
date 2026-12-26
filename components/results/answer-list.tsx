import { listAnswers } from "@/lib/answer-summary"
import type { WizardAnswers } from "@/lib/wizard-store"

/** Every answer behind the result, also the amounts that came from an imported declaration */
export function AnswerList({ answers }: { answers: WizardAnswers }) {
  return (
    <dl className="grid gap-x-8 pb-4 sm:grid-cols-2">
      {listAnswers(answers).map(({ stepId, label, value, isFromDocument }) => (
        <div key={`${stepId} ${label}`} className="flex items-baseline justify-between gap-4 border-b border-border py-2.5 text-sm">
          <dt className="text-muted-foreground">
            {label}
            {isFromDocument && <span className="block text-xs text-accent">Lu dans votre déclaration</span>}
          </dt>
          <dd className="shrink-0 text-right font-semibold text-card-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
