import { useState } from "react"
import { Check } from "lucide-react"
import { CheckAnswers } from "@/components/folder/check-answers"
import { FilingGuide } from "@/components/results/filing-guide"
import { UnlockCard } from "@/components/results/unlock-card"
import { Button } from "@/components/ui/button"
import { applyAmounts, type EditAmount } from "@/lib/answer-edit"
import type { TaxReport } from "@/lib/fiscal/belgium/report-types"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { countLines } from "@/lib/filing-progress"
import type { useFilingProgress } from "@/lib/use-filing-progress"
import type { ChangeAnswers, WizardAnswers } from "@/lib/wizard-store"
import { cn } from "@/lib/utils"

interface FilingTabProps {
  answers: WizardAnswers
  result: TaxResult
  report: TaxReport
  simulationId: string
  filing: ReturnType<typeof useFilingProgress>
  onChangeAnswers: ChangeAnswers
}

/** Two steps: read every answer again, which is free, then copy the lines into MyMinfin */
export function FilingTab({ answers, result, report, simulationId, filing, onChangeAnswers }: FilingTabProps) {
  const { progress, change, error, retry } = filing
  const [step, setStep] = useState<"check" | "copy">(progress.isChecked ? "copy" : "check")
  const [isQuestionOpen, setIsQuestionOpen] = useState(false)
  const { guide } = report
  const taxYear = answers.taxYear ?? 0

  const open = (next: "check" | "copy") => {
    setStep(next)
    window.scrollTo({ top: 0 })
  }
  const confirm = () => {
    if (progress.hasForeignAccounts === null) {
      setIsQuestionOpen(true)
      document.getElementById("foreign-accounts")?.scrollIntoView({ block: "center" })
      return
    }
    if (!progress.isChecked) change({ isChecked: true, isSent: false })
    open("copy")
  }

  const editAmount: EditAmount = async (id, boxes) => {
    await onChangeAnswers((current) => applyAmounts(current, id, boxes))
    // The new amounts have to be confirmed too
    if (progress.isChecked) change({ isChecked: false })
  }

  const steps = [
    { id: "check", label: "Vérifier mes réponses", onClick: () => open("check") },
    { id: "copy", label: "Finaliser ma déclaration", onClick: confirm },
  ]

  return (
    <div>
      <ol className="mb-8 flex flex-wrap gap-x-7 gap-y-1 print:hidden">
        {steps.map(({ id, label, onClick }, i) => {
          const isOpen = id === step
          const isDone = id === "check" && progress.isChecked && !isOpen
          return (
            <li key={id}>
              <button
                type="button"
                aria-current={isOpen ? "step" : undefined}
                onClick={onClick}
                className={cn(
                  "flex min-h-11 items-center gap-2.5 text-sm font-semibold sm:text-base",
                  isOpen ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold",
                    isOpen ? "bg-primary text-primary-foreground" : "bg-accent/15 text-primary",
                  )}
                >
                  {isDone ? <Check className="h-4 w-4" /> : i + 1}
                </span>
                {label}
              </button>
            </li>
          )
        })}
      </ol>

      {error && (
        <p role="alert" className="mb-6 flex flex-wrap items-center gap-3 text-sm text-destructive">
          {error}
          <Button variant="outline" size="sm" onClick={() => void retry()}>
            Réessayer
          </Button>
        </p>
      )}

      {step === "check" ? (
        <CheckAnswers
          answers={answers}
          balance={result.refundOrBalance}
          simulationId={simulationId}
          hasForeignAccounts={progress.hasForeignAccounts}
          isQuestionOpen={isQuestionOpen}
          onForeignAccounts={(hasForeignAccounts) => {
            setIsQuestionOpen(false)
            change({ hasForeignAccounts })
          }}
          onEditAmount={editAmount}
          onConfirm={confirm}
        />
      ) : guide.status === "ready" ? (
        <FilingGuide guide={guide} progress={progress} onChange={change} />
      ) : guide.status === "unavailable" ? (
        <p className="text-foreground">
          La liste des lignes à recopier n&apos;est pas encore disponible pour la déclaration {taxYear}. Elle le sera
          dès que Magifin aura vérifié le formulaire officiel de cette année.
        </p>
      ) : (
        <div className="space-y-8">
          <section>
            <h2 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-foreground">
              Vos {countLines(guide, progress).total} lignes sont prêtes
            </h2>
            <p className="mt-2 max-w-xl text-muted-foreground">
              Vos réponses sont vérifiées. Pour chaque ligne, Magifin vous donne la page, le code et le montant à
              mettre dans MyMinfin.
            </p>
            <div aria-hidden className="mt-5 divide-y divide-border border-y border-border">
              {["w-56", "w-40", "w-48"].map((width) => (
                <div key={width} className="flex h-14 items-center gap-4">
                  <span className="h-6 w-6 shrink-0 rounded-md border-2 border-border" />
                  <span className={`h-3 max-w-1/2 rounded-full bg-muted ${width}`} />
                  <span className="ml-auto h-3 w-16 rounded-full bg-muted" />
                </div>
              ))}
            </div>
          </section>
          <UnlockCard
            title="Ouvrez votre guide MyMinfin"
            text="La liste à suivre ligne par ligne, à cocher, à imprimer ou à garder à côté de vous."
            taxYear={taxYear}
            unlockedYears={report.unlockedYears}
            simulationId={simulationId}
            tab="remplir"
          />
        </div>
      )}
    </div>
  )
}
