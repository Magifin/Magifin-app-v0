import { ArrowRight, ChevronRight, ExternalLink, Lock } from "lucide-react"
import { AdvantageOverview } from "@/components/results/advantage-overview"
import { ResultAmount } from "@/components/results/result-amount"
import { UnlockCard } from "@/components/results/unlock-card"
import { Button } from "@/components/ui/button"
import { countLines, isDeclarationSent, type FilingProgress } from "@/lib/filing-progress"
import type { NeededDocument } from "@/lib/dashboard-items"
import type { WizardMapping } from "@/lib/fiscal/belgium/household/from-wizard"
import type { TaxReport } from "@/lib/fiscal/belgium/report-types"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { MYMINFIN_URL } from "@/lib/myminfin"
import type { FolderTab } from "@/lib/resume-url"
import type { WizardAnswers } from "@/lib/wizard-store"

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count > 1 ? many : one}`

interface SummaryTabProps {
  answers: WizardAnswers
  result: TaxResult
  report: TaxReport
  mapping: WizardMapping | null
  documents: NeededDocument[]
  progress: FilingProgress
  simulationId: string
  onOpenTab: (tab: FolderTab) => void
}

const rowClass = "flex min-h-18 w-full items-center gap-4 py-3 text-left transition-colors hover:bg-muted/40"

export function SummaryTab({
  answers,
  result,
  report,
  mapping,
  documents,
  progress,
  simulationId,
  onOpenTab,
}: SummaryTabProps) {
  const { guide, level } = report
  const toCheck = report.summary.now.count
  const toComplete = documents.filter((doc) => !doc.filledIn).length
  const lines = countLines(guide, progress)

  const steps: { label: string; status: string; tab?: FolderTab; isLocked?: boolean }[] = [
    {
      label: "Vérifier mes avantages",
      status: toCheck ? `${plural(toCheck, "avantage")} à vérifier` : "Aucun oubli trouvé dans vos réponses",
      tab: "avantages",
    },
    {
      label: "Rassembler mes documents",
      status: toComplete ? `${plural(toComplete, "montant")} à compléter` : "Tous les montants sont indiqués",
      tab: "documents",
    },
    {
      label: "Finaliser ma déclaration",
      status:
        guide.status === "unavailable"
          ? "Pas encore disponible pour cette année"
          : !progress.isChecked
            ? `Relisez vos réponses, puis ${plural(lines.total, "ligne")} à recopier`
            : guide.status === "locked"
              ? `${plural(lines.total, "ligne prête", "lignes prêtes")}, à débloquer`
              : `${lines.done} sur ${plural(lines.total, "ligne recopiée", "lignes recopiées")}`,
      tab: "remplir",
      // Reading the answers again is free
      isLocked: guide.status === "locked" && progress.isChecked,
    },
    {
      label: "Envoyer dans MyMinfin",
      status: isDeclarationSent(progress) ? "Envoyée" : "Par vous, à la fin",
    },
  ]

  return (
    <div className="space-y-10">
      <ResultAmount
        answers={answers}
        result={result}
        mapping={mapping}
        simulationId={simulationId}
        toCheck={toCheck}
      />
      <AdvantageOverview summary={report.summary} taxYear={answers.taxYear ?? 0} />
      <section>
        <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">
          Ce qu&apos;il reste à faire
        </h2>
        <ol className="mt-3 divide-y divide-border border-y border-border">
          {steps.map(({ label, status, tab, isLocked }, i) => {
            const Icon = !tab ? ExternalLink : isLocked ? Lock : ChevronRight
            const row = (
              <>
                <span
                  aria-hidden
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/15 text-sm font-bold text-primary"
                >
                  {i + 1}
                </span>
                <span className="flex-1">
                  <span className="block font-semibold text-card-foreground">{label}</span>
                  <span className="block text-sm text-muted-foreground">{status}</span>
                </span>
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </>
            )
            return (
              <li key={label}>
                {tab ? (
                  <button type="button" className={rowClass} onClick={() => onOpenTab(tab)}>
                    {row}
                  </button>
                ) : (
                  <a href={MYMINFIN_URL} target="_blank" rel="noopener noreferrer" className={rowClass}>
                    {row}
                  </a>
                )}
              </li>
            )
          })}
        </ol>
      </section>
      {level === "free" && (
        <UnlockCard
          title="Passez du résultat à la déclaration"
          text={
            guide.status === "locked"
              ? "Tous vos avantages en détail, et chaque ligne à compléter dans MyMinfin."
              : "Tous vos avantages en détail, avec le montant, les conditions et la preuve de chacun."
          }
          taxYear={answers.taxYear ?? 0}
          unlockedYears={report.unlockedYears}
          simulationId={simulationId}
        />
      )}
      {guide.status === "ready" && (
        <Button size="lg" onClick={() => onOpenTab("remplir")}>
          Finaliser ma déclaration
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      )}
    </div>
  )
}
