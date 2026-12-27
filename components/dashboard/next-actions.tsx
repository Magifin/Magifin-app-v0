import type { ReactNode } from "react"
import Link from "next/link"
import { Check, CircleAlert, PiggyBank, type LucideIcon } from "lucide-react"
import { SpaceCard } from "@/components/dashboard/space-card"
import { PartnerButton } from "@/components/results/partner-button"
import { PartnerTag } from "@/components/results/tag"
import { Button } from "@/components/ui/button"
import { IconCircle } from "@/components/ui/icon-circle"
import type { FilingProgress } from "@/lib/filing-progress"
import type { IncompleteItem } from "@/lib/optimisations"
import { buildResumeUrl } from "@/lib/resume-url"

interface ActionProps {
  icon: LucideIcon
  tone: "done" | "todo" | "partner"
  title: ReactNode
  text: string
  /** The buttons */
  children?: ReactNode
}

const Action = ({ icon, tone, title, text, children }: ActionProps) => (
  <li className="flex items-center gap-3 py-3">
    <IconCircle icon={icon} tone={tone} className="h-10 w-10 self-start" />
    <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="min-w-0 flex-1 basis-52">
        <div className="text-sm font-semibold text-card-foreground">{title}</div>
        <p className="mt-0.5 text-xs text-muted-foreground">{text}</p>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  </li>
)

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <div>
    <h3 className="text-xs font-semibold text-muted-foreground">{title}</h3>
    <ul className="mt-1">{children}</ul>
  </div>
)

interface NextActionsProps {
  simulationId: string
  /** Amounts and answers the calculation still needs */
  missing: IncompleteItem[]
  hasForeignAccounts: FilingProgress["hasForeignAccounts"]
  onForeignAccounts: (value: boolean | null) => void
  /** Until when a payment for a pension counts. Null when it has no use for this person. */
  pension: { payBefore: number; filingYear: number } | null
}

/** What this person can do: now, before the end of the year, and what is done */
export function NextActions({
  simulationId,
  missing,
  hasForeignAccounts,
  onForeignAccounts,
  pension,
}: NextActionsProps) {
  const isAnswered = hasForeignAccounts !== null
  return (
    <SpaceCard title="Prochaines actions">
      <div className="flex flex-col gap-5">
        <Group title="Maintenant">
          {missing.map((item) => (
            <Action key={item.id} icon={CircleAlert} tone="todo" title={item.label} text={item.reason}>
              <Button size="sm" className="min-w-24" asChild>
                <Link href={buildResumeUrl(item.stepId, simulationId)} aria-label={`Compléter : ${item.label}`}>
                  Compléter
                </Link>
              </Button>
            </Action>
          ))}
          {!isAnswered && (
            <Action
              icon={CircleAlert}
              tone="todo"
              title="Avez-vous un compte ou une assurance-vie à l'étranger ?"
              text="Réponse demandée dans la déclaration"
            >
              {[true, false].map((value) => (
                <Button key={String(value)} size="sm" className="min-w-14" onClick={() => onForeignAccounts(value)}>
                  {value ? "Oui" : "Non"}
                </Button>
              ))}
            </Action>
          )}
          {isAnswered && missing.length === 0 && (
            <Action icon={Check} tone="done" title="Aucune réponse ne manque" text="Suivez le bouton vert en haut de la page." />
          )}
        </Group>
        {pension && (
          <Group title={`Avant le 31 décembre ${pension.payBefore}`}>
            <Action
              icon={PiggyBank}
              tone="partner"
              title={
                <span className="flex flex-wrap items-center gap-2">
                  Épargne pension
                  <PartnerTag />
                </span>
              }
              text={`Votre versement compte pour votre déclaration ${pension.filingYear}.`}
            >
              <PartnerButton source="dashboard" size="sm" />
            </Action>
          </Group>
        )}
        {isAnswered && (
          <Group title="Déjà répondu">
            <Action
              icon={Check}
              tone="done"
              title="Compte ou assurance-vie à l'étranger"
              text={`Réponse : ${hasForeignAccounts ? "oui" : "non"}`}
            >
              <Button
                variant="outline"
                size="sm"
                className="min-w-24"
                onClick={() => onForeignAccounts(null)}
                aria-label="Modifier : compte ou assurance-vie à l'étranger"
              >
                Modifier
              </Button>
            </Action>
          </Group>
        )}
      </div>
    </SpaceCard>
  )
}
