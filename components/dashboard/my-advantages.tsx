import Link from "next/link"
import { Lock } from "lucide-react"
import { SpaceCard, SpaceRow } from "@/components/dashboard/space-card"
import { Button } from "@/components/ui/button"
import type { TaxReport } from "@/lib/fiscal/belgium/report-types"
import { PRICES, buildOffersUrl } from "@/lib/offers"
import type { SavingItem } from "@/lib/optimisations"
import { buildFolderUrl } from "@/lib/resume-url"

interface MyAdvantagesProps {
  simulationId: string
  taxYear: number
  savings: SavingItem[]
  report: TaxReport
}

const count = (n: number, text: string) => `${n} avantage${n > 1 ? "s" : ""} ${text}${n > 1 ? "s" : ""}`

/** What the calculation holds already, and what this person can still use */
export function MyAdvantages({ simulationId, taxYear, savings, report }: MyAdvantagesProps) {
  const url = buildFolderUrl(simulationId, "avantages")
  const possible = report.summary.now.count + report.summary.later.count
  const isPaid = report.level === "paid"
  return (
    <SpaceCard title="Mes avantages">
      <ul className="flex flex-col gap-5">
        <SpaceRow
          title={savings.length > 0 ? count(savings.length, "déjà compté") : "Aucun avantage compté pour l'instant"}
          status={savings.map(({ title }) => title).join(", ")}
        >
          <Button variant="outline" size="sm" asChild>
            <Link href={url} aria-label="Voir mes avantages">
              Voir
            </Link>
          </Button>
        </SpaceRow>
        {possible > 0 && (
          <SpaceRow
            title={count(possible, "encore possible")}
            status={
              isPaid ? (
                "Le montant, les conditions et la preuve à garder pour chacun"
              ) : (
                <span className="flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Montants et conditions avec la déclaration débloquée
                </span>
              )
            }
          >
            {isPaid ? (
              <Button size="sm" asChild>
                <Link href={url} aria-label="Voir les avantages encore possibles">
                  Voir
                </Link>
              </Button>
            ) : (
              <Button size="sm" asChild>
                <Link href={buildOffersUrl({ simulationId, tab: "avantages", taxYear, offer: "declaration" })}>
                  Débloquer pour {PRICES.declaration}&nbsp;€
                </Link>
              </Button>
            )}
          </SpaceRow>
        )}
      </ul>
    </SpaceCard>
  )
}
