import { AnswerList } from "@/components/results/answer-list"
import type { WizardAnswers } from "@/lib/wizard-store"

interface EditAnswersProps {
  answers: WizardAnswers
  simulationId?: string
}

/** The answers in a block of their own, for a page without a result or after "Modifier mes réponses" */
export function EditAnswers(props: EditAnswersProps) {
  return (
    <section className="rounded-2xl border border-border bg-card px-6 pt-6 shadow-sm">
      <h2 className="mb-4 font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">Vos réponses</h2>
      <AnswerList {...props} />
    </section>
  )
}
