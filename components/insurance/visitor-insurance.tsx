"use client"

import { HowItWorks, GoodToKnow, InsuranceNotice, LongTermSavings, OwnCalculation, PensionPlan } from "@/components/insurance/overview"
import { UnsavedSimulationBanner } from "@/components/unsaved-simulation-banner"
import { generalPensionExample } from "@/lib/pension-rule"
import { useStartedDraft } from "@/lib/use-started-draft"
import { useTaxResult } from "@/lib/use-tax-result"
import { useWizard } from "@/lib/wizard-store"

/**
 * Insurance for a visitor. The general rule comes first, so nobody has to do a declaration to see it.
 * With enough answers in this browser, it is the same calculation as in the personal space.
 */
export function VisitorInsurance({ year }: { year: number }) {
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
        text="Selon vos réponses, un versement de plus ne ferait pas, ou presque pas, baisser votre impôt."
        href="/results"
        action="Voir mes résultats"
      />
    )
  } else {
    plan = <PensionPlan example={generalPensionExample(year)} action="main" isVisitor isGeneral />
  }

  return (
    <div className="flex flex-col gap-6">
      {plan}
      {draft ? <UnsavedSimulationBanner className="mb-0" isSecondary /> : <OwnCalculation href="/wizard?new=true" />}
      <HowItWorks />
      <GoodToKnow />
      <LongTermSavings hasAction isVisitor />
    </div>
  )
}
