import Link from "next/link"
import { ArrowRight, Check, PiggyBank } from "lucide-react"
import { SpaceCard } from "@/components/dashboard/space-card"
import { PartnerTag } from "@/components/results/tag"
import { Button } from "@/components/ui/button"
import { IconCircle } from "@/components/ui/icon-circle"
import type { PensionExample } from "@/lib/fiscal/belgium/report-types"
import { formatMoney } from "@/lib/formatMoney"
import { CALL_TIMES, PRODUCT_NAMES, REQUEST_DETAILS_URL, type SavedInsuranceRequest } from "@/lib/insurance-request"
import { INSURANCE_URL } from "@/lib/offers"

interface MyInsuranceProps {
  /** What pension savings can bring. Null when they bring nothing. */
  example: PensionExample | null
  /** The open request for an offer */
  request: SavedInsuranceRequest | null
}

/** The last block of "Mon espace": what pension savings can bring or the open request, and the way to the page about it */
export const MyInsurance = ({ example, request }: MyInsuranceProps) => (
  <SpaceCard title="Mes assurances">
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
      <div className="flex min-w-0 flex-1 basis-72 items-center gap-4">
        <IconCircle icon={request ? Check : PiggyBank} tone={request ? "done" : "possible"} />
        <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="font-semibold text-card-foreground">{PRODUCT_NAMES[request?.product ?? "pension"]}</h3>
            <PartnerTag />
          </div>
          {request ? (
            <p className="mt-1 text-sm text-card-foreground">
              Demande enregistrée. Maron vous appelle, {CALL_TIMES[request.callTime].toLowerCase()}.
            </p>
          ) : (
            example && (
              <p className="mt-1 text-sm text-card-foreground">
                Jusqu&apos;à{" "}
                <strong className="text-accent">
                  {formatMoney(Math.max(...example.options.map(({ gain }) => gain)))}
                </strong>{" "}
                d&apos;impôt en moins dans votre déclaration {example.filingYear}
              </p>
            )
          )}
        </div>
      </div>
      <Button variant={request ? "outline" : "default"} asChild>
        <Link href={request ? REQUEST_DETAILS_URL : INSURANCE_URL}>
          {request ? "Voir ma demande" : "Voir ce que je gagne"}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </Button>
    </div>
  </SpaceCard>
)
