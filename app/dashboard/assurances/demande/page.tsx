"use client"

import { Suspense, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { BackLink } from "@/components/dashboard/back-link"
import { ShowParentInMenu } from "@/components/dashboard/show-in-menu"
import { RequestForm } from "@/components/insurance/request-form"
import { useAuth } from "@/lib/auth-context"
import { INSURANCE_URL } from "@/lib/offers"
import { useCurrentSimulation } from "@/lib/use-current-simulation"
import { useInsuranceRequest } from "@/lib/use-insurance-request"
import { useTaxResult } from "@/lib/use-tax-result"

function Questions() {
  const router = useRouter()
  const params = useSearchParams()
  const { user, profile, isLoading } = useAuth()
  const { request, loading: isRequestLoading } = useInsuranceRequest()
  const { simulation, loading } = useCurrentSimulation()
  const tax = useTaxResult(simulation?.wizard_answers ?? null)

  // One request at a time: the page about insurance shows the open one
  useEffect(() => {
    if (request) router.replace(INSURANCE_URL)
  }, [request, router])

  if (isLoading || !user || isRequestLoading || request || loading || tax.loading) {
    return (
      <div role="status" aria-label="Chargement" className="flex justify-center py-20">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  const product = params.get("produit") === "long_term" ? "long_term" : "pension"
  const example = product === "pension" ? (tax.report?.pensionExample ?? null) : null
  const amounts = example?.options.map(({ perPerson }) => perPerson) ?? []
  const asked = Number(params.get("montant"))
  return (
    <RequestForm
      product={product}
      year={tax.report?.summary.later.payBefore ?? new Date().getFullYear()}
      example={example}
      amount={amounts.includes(asked) ? asked : (amounts.at(-1) ?? null)}
      name={[profile?.first_name, profile?.last_name].filter(Boolean).join(" ")}
      email={user.email ?? ""}
      onSent={() => router.push(INSURANCE_URL)}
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
