"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowRight } from "lucide-react"
import { DeclarationCard, DeclarationSteps } from "@/components/dashboard/declaration-card"
import { DashboardHeader } from "@/components/dashboard/header"
import { MyAdvantages } from "@/components/dashboard/my-advantages"
import { MyDocuments } from "@/components/dashboard/my-documents"
import { MyInsurance } from "@/components/dashboard/my-insurance"
import { MySimulations } from "@/components/dashboard/my-simulations"
import { NextActions } from "@/components/dashboard/next-actions"
import { CertificateDialog } from "@/components/documents/certificate-dialog"
import { Button } from "@/components/ui/button"
import { UnsavedSimulationBanner } from "@/components/unsaved-simulation-banner"
import { useAuth } from "@/lib/auth-context"
import { changeSimulation } from "@/lib/change-simulation"
import { getNeededDocuments } from "@/lib/dashboard-items"
import { getNextStep } from "@/lib/next-step"
import { getIncompleteItems, getSavings } from "@/lib/optimisations"
import { buildImportUrl, buildResumeUrl } from "@/lib/resume-url"
import type { Simulation } from "@/lib/supabase/types"
import { useCurrentSimulation } from "@/lib/use-current-simulation"
import { useDocuments, type UserDocuments } from "@/lib/use-documents"
import { useFilingProgress } from "@/lib/use-filing-progress"
import { useInsuranceDraft } from "@/lib/use-insurance-draft"
import { useInsuranceRequest } from "@/lib/use-insurance-request"
import { useTaxResult } from "@/lib/use-tax-result"
import { withDefaultAnswers, type ChangeAnswers } from "@/lib/wizard/answers"

/** For an account without any declaration: the two ways to start */
const FirstDeclaration = () => (
  <section className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
    <div className="flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
      <div className="max-w-md">
        <h2 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-card-foreground">
          Commencez votre déclaration
        </h2>
        <p className="mt-2 text-card-foreground">
          Ajoutez le PDF de votre déclaration MyMinfin. Magifin lit les montants, vous les vérifiez. C&apos;est gratuit.
        </p>
      </div>
      <div className="flex flex-col gap-2 lg:w-80">
        <Button size="lg" asChild>
          <Link href="/import?from=dashboard">
            Ajouter ma déclaration
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
        <Button variant="outline" size="lg" asChild>
          <Link href="/wizard?new=true">Répondre aux questions sans PDF</Link>
        </Button>
      </div>
    </div>
    <DeclarationSteps position={0} statuses={["À commencer", "Ensuite", "Ensuite", "Par vous, à la fin"]} />
  </section>
)

interface CurrentDeclarationProps {
  simulation: Simulation
  tax: ReturnType<typeof useTaxResult>
  files: UserDocuments
  onAddDocument: () => void
  onChange: ChangeAnswers
}

/** Everything about the declaration opened or changed last */
function CurrentDeclaration({ simulation, tax, files, onAddDocument, onChange }: CurrentDeclarationProps) {
  const { id, name, tax_year: taxYear, wizard_answers: saved } = simulation
  const { mapping, result, report } = tax
  const { progress, change, error, retry } = useFilingProgress(id, saved.filing)
  const { request, loading: isRequestLoading } = useInsuranceRequest()
  const started = useInsuranceDraft()
  const draft = isRequestLoading || request ? null : started
  const answers = withDefaultAnswers(saved)
  const canSavePension = report?.opportunities.some((item) => item.id === "pension")

  return (
    <div className="flex flex-col gap-6">
      <DeclarationCard
        {...{ id, name, taxYear }}
        balance={result?.refundOrBalance}
        next={getNextStep({ id, taxYear, answers, mapping, report, progress })}
        error={tax.error}
        onSent={(isSent) => change({ isSent })}
      />
      {error && (
        <p role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">
          {error}
          <Button variant="outline" size="sm" onClick={() => void retry()}>
            Réessayer
          </Button>
        </p>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        <MyDocuments
          simulationId={id}
          taxYear={taxYear}
          answers={answers}
          documents={getNeededDocuments(saved)}
          files={files}
          onAdd={onAddDocument}
          onChange={onChange}
        />
        <MyAdvantages
          simulationId={id}
          taxYear={taxYear}
          savings={getSavings(result)}
          report={result && report}
        />
        <NextActions
          simulationId={id}
          missing={getIncompleteItems(answers)}
          hasForeignAccounts={progress.hasForeignAccounts}
          onForeignAccounts={(hasForeignAccounts) => change({ hasForeignAccounts })}
          pension={canSavePension && report ? report.summary.later : null}
          hasRequest={!!request}
          hasDraft={draft?.product === "pension"}
        />
        <MySimulations unlockedYears={report?.unlockedYears ?? []} />
      </div>
      {(request || draft || report?.pensionExample) && (
        <MyInsurance example={report?.pensionExample ?? null} request={request} draft={draft} />
      )}
    </div>
  )
}

/** "Mon espace": where the declaration stands, and the next thing to do */
export default function DashboardPage() {
  const router = useRouter()
  const { profile } = useAuth()
  const { simulation, loading, failed, update } = useCurrentSimulation()
  // Always calculated with the current rules, also for a simulation saved earlier
  const tax = useTaxResult(simulation?.wizard_answers ?? null)
  const files = useDocuments()
  const [isReaderOpen, setIsReaderOpen] = useState(false)

  const change: ChangeAnswers = async (next) => {
    if (simulation) update(await changeSimulation(simulation, next))
  }

  return (
    <div className="mx-auto max-w-5xl">
      <UnsavedSimulationBanner />
      <DashboardHeader title={profile?.first_name ? `Bonjour, ${profile.first_name}` : "Bonjour"} hasMainButton />

      {loading && (
        <div role="status" aria-label="Chargement" className="flex justify-center py-20">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      )}
      {failed && (
        <p role="alert" className="mb-6 text-sm text-destructive">
          Vos simulations n&apos;ont pas pu être chargées. Rechargez la page pour réessayer.
        </p>
      )}
      {!loading && !failed && (
        <div className="flex flex-col gap-6">
          {simulation ? (
            <CurrentDeclaration
              // New answers come with their own progress
              key={`${simulation.id} ${simulation.updated_at}`}
              simulation={simulation}
              tax={tax}
              files={files}
              onAddDocument={() => setIsReaderOpen(true)}
              onChange={change}
            />
          ) : (
            <FirstDeclaration />
          )}
        </div>
      )}

      {simulation && isReaderOpen && (
        <CertificateDialog
          answers={withDefaultAnswers(simulation.wizard_answers)}
          taxYear={simulation.tax_year}
          simulationId={simulation.id}
          importUrl={buildImportUrl(simulation.id, "dashboard")}
          onClose={() => setIsReaderOpen(false)}
          onApply={change}
          onOpenStep={(stepId) => router.push(buildResumeUrl(stepId, simulation.id))}
          files={files}
        />
      )}
    </div>
  )
}
