"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Check } from "lucide-react"
import { InsuranceSteps } from "@/components/insurance/how-it-works"
import { RequestRecap } from "@/components/insurance/request-recap"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Fold } from "@/components/ui/fold"
import { IconCircle } from "@/components/ui/icon-circle"
import { buildChangeUrl, CALL_TIMES, PRODUCT_NAMES, type SavedInsuranceRequest } from "@/lib/insurance-request"
import { requestJson } from "@/lib/request-json"
import { INSURANCE_REQUESTS_API } from "@/lib/use-insurance-request"

interface RequestStatusProps {
  request: SavedInsuranceRequest
  onCancelled: () => void
}

/** Where a request for an offer stands, and the way to cancel it */
export function RequestStatus({ request, onCancelled }: RequestStatusProps) {
  const router = useRouter()
  // Someone who asked to see the request, or just changed it, finds it open
  const isOpen = useSearchParams().has("demande")
  const [isCancelling, setIsCancelling] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cancel = async () => {
    setIsCancelling(true)
    setError(null)
    try {
      await requestJson(INSURANCE_REQUESTS_API, "DELETE")
      onCancelled()
    } catch (e) {
      setError((e as Error).message)
      setIsCancelling(false)
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="flex items-start gap-4">
        <IconCircle icon={Check} tone="done" />
        <div>
          <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-card-foreground">
            Votre demande est enregistrée
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {PRODUCT_NAMES[request.product]}. {request.contactBy === "email" ? (
              <>
                Assurances Maron vous écrit à <span className="break-words">{request.email}</span>.
              </>
            ) : (
              <>
                Assurances Maron vous appelle au <span className="whitespace-nowrap">{request.phone}</span>,{" "}
                {CALL_TIMES[request.callTime].toLowerCase()}.
              </>
            )}
          </p>
        </div>
      </div>
      <InsuranceSteps hasRequest />
      <Fold title="Voir et modifier ma demande" defaultOpen={isOpen} className="mt-5 border-t border-border">
        <RequestRecap request={request} onEdit={(step) => router.push(buildChangeUrl(step))} />
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" className="mt-4" disabled={isCancelling}>
              Annuler ma demande
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Annuler votre demande&nbsp;?</AlertDialogTitle>
              <AlertDialogDescription>
                Maron ne vous préparera pas d&apos;offre. Vous pourrez refaire une demande à tout moment.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Garder ma demande</AlertDialogCancel>
              <Button onClick={() => void cancel()} disabled={isCancelling}>
                Annuler ma demande
              </Button>
            </AlertDialogFooter>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </AlertDialogContent>
        </AlertDialog>
      </Fold>
    </section>
  )
}
