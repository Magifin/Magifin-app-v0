import Link from "next/link"
import { CalendarClock, CheckCircle2, CircleAlert } from "lucide-react"
import { SpaceCard, SpaceList, SpaceRow } from "@/components/dashboard/space-card"
import { StatusLine } from "@/components/documents/document-status"
import { RequestButton } from "@/components/insurance/request-button"
import { PartnerTag } from "@/components/results/tag"
import { Button } from "@/components/ui/button"
import type { FilingProgress } from "@/lib/filing-progress"
import { buildRequestUrl, REQUEST_DETAILS_URL } from "@/lib/insurance-request"
import type { IncompleteItem } from "@/lib/optimisations"
import { buildResumeUrl } from "@/lib/resume-url"

interface NextActionsProps {
  simulationId: string
  /** Amounts and answers the calculation still needs */
  missing: IncompleteItem[]
  hasForeignAccounts: FilingProgress["hasForeignAccounts"]
  onForeignAccounts: (value: boolean | null) => void
  /** Until when a payment for a pension counts. Null when it has no use for this person. */
  pension: { payBefore: number; filingYear: number } | null
  /** An offer for an insurance contract was already asked */
  hasRequest: boolean
  /** A request for pension savings was started and not sent */
  hasDraft: boolean
}

/** What this person can do, most urgent first, in the same rows as the documents and the simulations */
export function NextActions({
  simulationId,
  missing,
  hasForeignAccounts,
  onForeignAccounts,
  pension,
  hasRequest,
  hasDraft,
}: NextActionsProps) {
  const isAnswered = hasForeignAccounts !== null
  return (
    <SpaceCard
      title="Prochaines actions"
      footer={
        <Button variant="outline" className="w-full" asChild>
          <Link href={`/dashboard/optimisation?simulationId=${simulationId}`}>Voir mon optimisation fiscale</Link>
        </Button>
      }
    >
      <SpaceList>
        {missing.map((item) => (
          <SpaceRow
            key={item.id}
            title={item.label}
            status={<StatusLine icon={CircleAlert} tone="todo" label="Réponse manquante" className="text-xs" />}
          >
            <Button size="sm" className="min-w-28" asChild>
              <Link href={buildResumeUrl(item.stepId, simulationId)} aria-label={`Compléter : ${item.label}`}>
                Compléter
              </Link>
            </Button>
          </SpaceRow>
        ))}
        {!isAnswered && (
          <SpaceRow
            title="Avez-vous un compte ou une assurance-vie à l'étranger&nbsp;?"
            status={<StatusLine icon={CircleAlert} tone="todo" label="Réponse manquante" className="text-xs" />}
          >
            {[true, false].map((value) => (
              <Button key={String(value)} size="sm" className="min-w-13" onClick={() => onForeignAccounts(value)}>
                {value ? "Oui" : "Non"}
              </Button>
            ))}
          </SpaceRow>
        )}
        {pension && (
          <SpaceRow
            title={
              <span className="flex flex-wrap items-center gap-2">
                Épargne pension
                <PartnerTag />
              </span>
            }
            status={
              hasRequest ? (
                <StatusLine icon={CheckCircle2} tone="done" label="Demande enregistrée" className="text-xs" />
              ) : hasDraft ? (
                <StatusLine icon={CircleAlert} tone="todo" label="Demande pas encore envoyée" className="text-xs" />
              ) : (
                <StatusLine
                  icon={CalendarClock}
                  tone="todo"
                  label={`À verser avant le 31 décembre ${pension.payBefore}`}
                  className="text-xs"
                />
              )
            }
          >
            {hasRequest ? (
              <Button variant="outline" size="sm" asChild>
                <Link href={REQUEST_DETAILS_URL}>Voir ma demande</Link>
              </Button>
            ) : hasDraft ? (
              <Button size="sm" className="min-w-28" asChild>
                <Link href={buildRequestUrl("pension")} aria-label="Continuer : demande d'épargne pension">
                  Continuer
                </Link>
              </Button>
            ) : (
              <RequestButton product="pension" size="sm" label="Demander une offre" />
            )}
          </SpaceRow>
        )}
        {isAnswered && (
          <SpaceRow
            title="Compte ou assurance-vie à l'étranger"
            status={
              <StatusLine
                icon={CheckCircle2}
                tone="done"
                label={`Vous avez répondu ${hasForeignAccounts ? "oui" : "non"}`}
                className="text-xs"
              />
            }
          >
            <Button
              variant="outline"
              size="sm"
              className="min-w-28"
              onClick={() => onForeignAccounts(null)}
              aria-label="Modifier : compte ou assurance-vie à l'étranger"
            >
              Modifier
            </Button>
          </SpaceRow>
        )}
      </SpaceList>
    </SpaceCard>
  )
}
