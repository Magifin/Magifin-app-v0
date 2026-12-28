"use client"

import { useSearchParams } from "next/navigation"
import { AdvantagesTab } from "@/components/folder/advantages-tab"
import { CalculationTab } from "@/components/folder/calculation-tab"
import { DocumentsTab } from "@/components/folder/documents-tab"
import { FilingTab } from "@/components/folder/filing-tab"
import { SummaryTab } from "@/components/folder/summary-tab"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getNeededDocuments } from "@/lib/dashboard-items"
import type { FilingProgress } from "@/lib/filing-progress"
import type { WizardMapping } from "@/lib/fiscal/belgium/household/from-wizard"
import type { TaxReport } from "@/lib/fiscal/belgium/report-types"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { useFilingProgress } from "@/lib/use-filing-progress"
import { buildFolderUrl, readFolderTab, type FolderTab } from "@/lib/resume-url"
import type { ChangeAnswers, WizardAnswers } from "@/lib/wizard-store"

const TABS: { id: FolderTab; label: string }[] = [
  { id: "resume", label: "Résultats" },
  { id: "avantages", label: "Avantages" },
  { id: "calcul", label: "Calcul" },
  { id: "documents", label: "Documents" },
  { id: "remplir", label: "Déclarer" },
]

interface FolderTabsProps {
  simulationId: string
  savedProgress: FilingProgress | undefined
  answers: WizardAnswers
  result: TaxResult
  report: TaxReport
  mapping: WizardMapping | null
  onChangeAnswers: ChangeAnswers
}

/** Everything about one declaration. The open tab is in the address, so it survives a reload. */
export function FolderTabs({
  simulationId,
  savedProgress,
  answers,
  result,
  report,
  mapping,
  onChangeAnswers,
}: FolderTabsProps) {
  const tab = readFolderTab(useSearchParams().get("tab")) ?? "resume"
  const openTab = (id: FolderTab) => {
    window.history.replaceState(null, "", buildFolderUrl(simulationId, id))
    window.scrollTo({ top: 0 })
  }
  const documents = getNeededDocuments(answers)
  // Kept here, so it stays when another tab is opened
  const filing = useFilingProgress(simulationId, savedProgress)
  const content = {
    resume: (
      <SummaryTab
        {...{ answers, result, report, mapping, documents, simulationId }}
        progress={filing.progress}
        onOpenTab={openTab}
      />
    ),
    avantages: <AdvantagesTab {...{ answers, result, report, simulationId }} />,
    documents: <DocumentsTab {...{ answers, documents, simulationId, onChangeAnswers }} onOpenTab={openTab} />,
    remplir: <FilingTab {...{ answers, result, report, simulationId, filing, onChangeAnswers }} />,
    calcul: <CalculationTab simulationId={simulationId} answers={answers} result={result} report={report} />,
  }

  return (
    <Tabs value={tab} onValueChange={(id) => openTab(id as FolderTab)} className="gap-0">
      <TabsList className="h-12 w-full justify-start gap-0.5 rounded-none bg-transparent p-0 sm:gap-1.5">
        {TABS.map(({ id, label }) => (
          <TabsTrigger
            key={id}
            value={id}
            className="h-12 rounded-t-xl rounded-b-none border-0 bg-accent/15 px-1.5 text-xs font-semibold data-[state=active]:bg-card data-[state=active]:shadow-none sm:flex-none sm:px-5 sm:text-sm"
          >
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={tab} className="rounded-b-2xl bg-card p-5 shadow-sm sm:rounded-tr-2xl sm:p-10">
        {content[tab]}
      </TabsContent>
    </Tabs>
  )
}
