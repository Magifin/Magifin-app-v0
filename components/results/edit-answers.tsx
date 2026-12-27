import Link from "next/link"
import { Edit3, FileUp } from "lucide-react"
import { AnswerList } from "@/components/results/answer-list"
import { Fold } from "@/components/ui/fold"
import { buildImportUrl, buildResumeUrl } from "@/lib/resume-url"
import { getAvailableSteps, type WizardAnswers } from "@/lib/wizard-store"

interface EditAnswersProps {
  answers: WizardAnswers
  simulationId?: string
}

export function EditAnswers(props: EditAnswersProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="flex items-center gap-2 font-[family-name:var(--font-heading)] font-bold text-card-foreground">
        <Edit3 className="h-4 w-4 text-accent" />
        Modifier mes réponses
      </h2>
      <AnswerLinks {...props} />
      <Fold title="Voir toutes les réponses utilisées" className="mt-4 border-t border-border">
        <AnswerList answers={props.answers} />
      </Fold>
    </section>
  )
}

/** Goes straight to one question of the wizard, to change only that answer */
export function AnswerLinks({ answers, simulationId }: EditAnswersProps) {
  return (
    <>
      <p className="mt-1 text-sm text-muted-foreground">
        Choisissez ce que vous voulez changer, puis revenez à vos résultats.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {getAvailableSteps(answers).map((step) => (
          <Link
            key={step.id}
            href={buildResumeUrl(step.id, simulationId)}
            className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-muted/50"
          >
            {step.shortTitle}
          </Link>
        ))}
      </div>
      <Link
        href={buildImportUrl(simulationId, simulationId ? "folder" : "results")}
        className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        <FileUp className="h-4 w-4" />
        Ajouter ou remplacer ma déclaration MyMinfin (PDF)
      </Link>
    </>
  )
}
