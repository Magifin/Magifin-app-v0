import Link from "next/link"
import { CheckCircle2, CircleAlert } from "lucide-react"
import { SpaceCard, SpaceRow } from "@/components/dashboard/space-card"
import { PartnerButton } from "@/components/results/partner-button"
import { Tag } from "@/components/results/tag"
import { Button } from "@/components/ui/button"
import type { FilingProgress } from "@/lib/filing-progress"
import type { IncompleteItem } from "@/lib/optimisations"
import { buildResumeUrl } from "@/lib/resume-url"

interface TodoListProps {
  simulationId: string
  /** Amounts and answers the calculation still needs */
  missing: IncompleteItem[]
  hasForeignAccounts: FilingProgress["hasForeignAccounts"]
  onForeignAccounts: (value: boolean | null) => void
  /** Until when a payment for a pension counts. Null when it has no use for this person. */
  pension: { payBefore: number; filingYear: number } | null
}

const Missing = ({ children }: { children: string }) => (
  <span className="flex items-start gap-1.5 font-medium text-amber-800">
    <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden />
    {children}
  </span>
)

/** What this person can do now, most important first */
export function TodoList({
  simulationId,
  missing,
  hasForeignAccounts,
  onForeignAccounts,
  pension,
}: TodoListProps) {
  return (
    <SpaceCard title="À faire">
      <ul className="flex flex-col gap-5">
        {missing.map((item) => (
          <SpaceRow key={item.id} title={item.label} status={<Missing>{item.reason}</Missing>}>
            <Button size="sm" asChild>
              <Link href={buildResumeUrl(item.stepId, simulationId)} aria-label={`Compléter : ${item.label}`}>
                Compléter
              </Link>
            </Button>
          </SpaceRow>
        ))}
        {hasForeignAccounts === null ? (
          <SpaceRow
            title="Avez-vous un compte ou une assurance-vie à l'étranger ?"
            status={<Missing>Réponse manquante, demandée dans la déclaration</Missing>}
          >
            {[true, false].map((value) => (
              <Button key={String(value)} size="sm" className="min-w-14" onClick={() => onForeignAccounts(value)}>
                {value ? "Oui" : "Non"}
              </Button>
            ))}
          </SpaceRow>
        ) : (
          <SpaceRow
            title="Compte ou assurance-vie à l'étranger"
            status={
              <span className="flex items-center gap-1.5 font-medium text-primary">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Réponse : {hasForeignAccounts ? "oui" : "non"}
              </span>
            }
          >
            <Button
              variant="outline"
              size="sm"
              onClick={() => onForeignAccounts(null)}
              aria-label="Modifier : compte ou assurance-vie à l'étranger"
            >
              Modifier
            </Button>
          </SpaceRow>
        )}
        {pension && (
          <SpaceRow
            title={
              <span className="flex flex-wrap items-center gap-2">
                Épargne pension {pension.payBefore}
                <Tag tone="partner">Partenaire</Tag>
              </span>
            }
            status={`Un versement avant le 31 décembre ${pension.payBefore} compte pour votre déclaration ${pension.filingYear}.`}
          >
            <PartnerButton source="dashboard" size="sm" />
          </SpaceRow>
        )}
      </ul>
    </SpaceCard>
  )
}
