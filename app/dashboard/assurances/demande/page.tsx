"use client"

import { Suspense, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { BackLink } from "@/components/dashboard/back-link"
import { ShowParentInMenu } from "@/components/dashboard/show-in-menu"
import { RequestForm } from "@/components/insurance/request-form"
import { useAuth } from "@/lib/auth-context"
import { readChange, REQUEST_DETAILS_URL } from "@/lib/insurance-request"
import { INSURANCE_URL } from "@/lib/offers"
import { generalPensionExample, pensionRange, suggestedPension } from "@/lib/pension-rule"
import { useCurrentSimulation } from "@/lib/use-current-simulation"
import { useInsuranceDraft } from "@/lib/use-insurance-draft"
import { useInsuranceRequest } from "@/lib/use-insurance-request"
import { useTaxResult } from "@/lib/use-tax-result"

function Questions() {
  const router = useRouter()
  const params = useSearchParams()
  const { user, profile, isLoading } = useAuth()
  const { request, loading: isRequestLoading } = useInsuranceRequest()
  const draft = useInsuranceDraft()
  const { simulation, loading } = useCurrentSimulation()
  const tax = useTaxResult(simulation?.wizard_answers ?? null)

  const step = readChange(params)
  // One request at a time: the page about insurance shows the open one. Without one, there is nothing to change.
  const isElsewhere = !isRequestLoading && !!request !== !!step
  useEffect(() => {
    if (isElsewhere) router.replace(INSURANCE_URL)
  }, [isElsewhere, router])

  if (isLoading || !user || isRequestLoading || isElsewhere || loading || tax.loading) {
    return (
      <div role="status" aria-label="Chargement" className="flex justify-center py-20">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  const product = request?.product ?? (params.get("produit") === "long_term" ? "long_term" : "pension")
  const year = request?.year ?? tax.report?.summary.later.payBefore ?? new Date().getFullYear()
  const isGeneral = !tax.report
  const known = tax.report ? tax.report.pensionExample : generalPensionExample(year)
  const example = product === "pension" ? known : null
  const range = example && pensionRange(example)
  const started = draft?.product === product && draft.year === year ? draft : null
  // Just chosen on the page before, or in the questions that were started
  const amount = [Number(params.get("montant")), started?.answers.amount].find(
    (value) => range && value && value >= range.min && value <= range.max,
  )
  return (
    <RequestForm
      product={product}
      year={year}
      example={example}
      isGeneral={isGeneral}
      amount={amount ?? (example && suggestedPension(example))}
      name={[profile?.first_name, profile?.last_name].filter(Boolean).join(" ")}
      email={user.email ?? ""}
      userId={user.id}
      draft={started}
      saved={request && step ? { request, step } : undefined}
      onSent={() => router.push(step ? REQUEST_DETAILS_URL : INSURANCE_URL)}
    />
  )
}

/** The questions for an offer of the insurance partner */
export default function InsuranceRequestPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <ShowParentInMenu href={INSURANCE_URL} />
      <BackLink href={INSURANCE_URL}>Retour à mes assurances</BackLink>
      <Suspense>
        <Questions />
      </Suspense>
    </div>
  )
}
