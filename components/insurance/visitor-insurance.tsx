"use client"

import { HowItWorks, GoodToKnow, InsuranceNotice, PensionPlan } from "@/components/insurance/overview"
import { UnsavedSimulationBanner } from "@/components/unsaved-simulation-banner"
import { useStartedDraft } from "@/lib/use-started-draft"
import { useTaxResult } from "@/lib/use-tax-result"
import { useWizard } from "@/lib/wizard-store"

/** Insurance for a visitor: with the answers of this browser, the same calculation as in the personal space */
export function VisitorInsurance() {
  const { state } = useWizard()
  const draft = useStartedDraft()
  const tax = useTaxResult(draft ? state.answers : null)
  const example = tax.report?.pensionExample

  let plan = null
  if (tax.loading) {
    plan = (
      <div role="status" aria-label="Chargement" className="flex justify-center py-20">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  } else if (tax.error) {
    plan = (
      <p role="alert" className="text-sm text-destructive">
        Le calcul n&apos;a pas pu être chargé. Rechargez la page pour réessayer.
      </p>
    )
  } else if (example) {
    plan = <PensionPlan example={example} action="main" isVisitor />
  } else if (draft && tax.report) {
    plan = (
      <InsuranceNotice
        title="Pas d'épargne pension à ajouter"
        text="Selon vos réponses, un versement de plus ne ferait pas baisser votre impôt."
        href="/results"
        action="Voir mes résultats"
      />
    )
  } else if (!draft) {
    plan = (
      <InsuranceNotice
        title="Voyez ce qu'une épargne pension vous rapporte"
        text="Répondez à quelques questions : Magifin calcule l'impôt en moins pour vous. C'est gratuit et sans compte."
        href="/wizard?new=true"
        action="Répondre aux questions"
      />
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <UnsavedSimulationBanner className="mb-0" />
      {plan}
      <HowItWorks />
      <GoodToKnow />
    </div>
  )
}
