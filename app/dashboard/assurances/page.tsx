"use client"

import { BackLink } from "@/components/dashboard/back-link"
import { DashboardHeader } from "@/components/dashboard/header"
import { DraftNotice } from "@/components/insurance/draft-notice"
import { GoodToKnow, HowItWorks, InsuranceNotice, LongTermSavings, OwnCalculation, PensionPlan } from "@/components/insurance/overview"
import { RequestStatus } from "@/components/insurance/request-status"
import { UnsavedSimulationBanner } from "@/components/unsaved-simulation-banner"
import { generalPensionExample } from "@/lib/pension-rule"
import { useCurrentSimulation } from "@/lib/use-current-simulation"
import { useInsuranceDraft } from "@/lib/use-insurance-draft"
import { useInsuranceRequest } from "@/lib/use-insurance-request"
import { useTaxResult } from "@/lib/use-tax-result"

/** "Assurances": for now pension savings, the contract that lowers the tax */
export default function InsurancePage() {
  const { simulation, loading, failed } = useCurrentSimulation()
  const { request, loading: isRequestLoading, setRequest } = useInsuranceRequest()
  const tax = useTaxResult(simulation?.wizard_answers ?? null)
  const example = tax.report?.pensionExample
  const started = useInsuranceDraft()
  const draft = isRequestLoading || request ? null : started

  let plan = null
  if (loading || tax.loading || isRequestLoading) {
    plan = (
      <div role="status" aria-label="Chargement" className="flex justify-center py-20">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  } else if (failed || tax.error) {
    plan = (
      <p role="alert" className="text-sm text-destructive">
        Le calcul n&apos;a pas pu être chargé. Rechargez la page pour réessayer.
      </p>
    )
  } else if (example) {
    plan = (
      <PensionPlan example={example} action={request ? null : draft ? "other" : "main"} simulationId={simulation?.id} />
    )
  } else if (!simulation || !tax.report) {
    plan = (
      <>
        <PensionPlan
          example={generalPensionExample(new Date().getFullYear())}
          action={request ? null : draft ? "other" : "main"}
          isGeneral
        />
        {simulation ? (
          <OwnCalculation href="/dashboard" action="Compléter mes réponses" />
        ) : (
          <OwnCalculation href="/wizard?new=true" />
        )}
      </>
    )
  } else {
    plan = (
      <InsuranceNotice
        title="Pas d'épargne pension à ajouter"
        text="Selon vos réponses, un versement de plus ne ferait pas, ou presque pas, baisser votre impôt."
        href="/dashboard"
        action="Voir mon espace"
      />
    )
  }

  return (
    <div className="mx-auto max-w-5xl">
      <UnsavedSimulationBanner />
      <BackLink href="/dashboard">Retour à mon espace</BackLink>
      <DashboardHeader
        title="Assurances"
        description="Préparez votre pension et payez moins d'impôt."
        hasMainButton
      />
      <div className="flex flex-col gap-6">
        {request && <RequestStatus request={request} onCancelled={() => setRequest(null)} />}
        {draft && <DraftNotice draft={draft} />}
        {plan}
        {!request && <HowItWorks />}
        <GoodToKnow />
        <LongTermSavings hasAction={!request && !draft} />
      </div>
    </div>
  )
}
