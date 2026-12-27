import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { SpaceCard } from "@/components/dashboard/space-card"
import { AdvantageIcon, advantageAnchor } from "@/components/results/advantage-section"
import { Button } from "@/components/ui/button"
import { getAdvantageGroups, type AdvantageGroup, type AdvantageKind } from "@/lib/advantage-groups"
import type { TaxReport } from "@/lib/fiscal/belgium/report-types"
import { PRICES, buildOffersUrl } from "@/lib/offers"
import type { SavingItem } from "@/lib/optimisations"
import { buildFolderUrl } from "@/lib/resume-url"
import { cn } from "@/lib/utils"

interface MyAdvantagesProps {
  simulationId: string
  taxYear: number
  savings: SavingItem[]
  /** Null while the tax is being calculated, or when an answer is missing */
  report: TaxReport | null
}

/** What the advantages bring already and could still bring. A click opens that group in the tab "Avantages". */
export function MyAdvantages({ simulationId, taxYear, savings, report }: MyAdvantagesProps) {
  const url = buildFolderUrl(simulationId, "avantages")
  if (!report) {
    return (
      <SpaceCard title="Mes avantages">
        <p className="text-sm text-muted-foreground">Ils s&apos;affichent ici dès que votre résultat est calculé.</p>
      </SpaceCard>
    )
  }

  const { counted, now, later } = getAdvantageGroups(report, savings, taxYear)
  const isLocked = report.level !== "paid" && now.count + later.count > 0
  const longest = Math.max(counted.amount, now.amount, later.amount, 1)
  // The next declaration can be the one that is open, when its year is not over yet
  const { filingYear } = report.summary.later
  const parts: { title: string; rows: [AdvantageKind, AdvantageGroup][] }[] = [
    { title: `Pour votre déclaration ${taxYear}`, rows: [["counted", counted], ["now", now]] },
    { title: filingYear === taxYear ? "À préparer cette année" : `Pour l'année prochaine, ${filingYear}`, rows: [["later", later]] },
  ]
  const shown = parts
    .map(({ title, rows }) => ({ title, rows: rows.filter(([, group]) => group.count > 0) }))
    .filter(({ rows }) => rows.length > 0)

  return (
    <SpaceCard
      title="Mes avantages"
      footer={
        <>
          <Button variant="outline" className="flex-1" asChild>
            <Link href={url}>Voir mes avantages</Link>
          </Button>
          {isLocked && (
            <Button className="flex-1" asChild>
              <Link href={buildOffersUrl({ simulationId, tab: "avantages", taxYear, offer: "declaration" })}>
                Débloquer pour {PRICES.declaration}&nbsp;€
              </Link>
            </Button>
          )}
        </>
      }
    >
      {shown.length === 0 && (
        <p className="text-sm text-muted-foreground">Aucun avantage compté pour l&apos;instant.</p>
      )}
      <div className="flex flex-col gap-5">
        {shown.map(({ title, rows }) => (
          <div key={title}>
            <h3 className="text-xs font-semibold text-muted-foreground">{title}</h3>
            <ul className="-mx-3 mt-1">
              {rows.map(([kind, group]) => (
                <li key={kind}>
                  <Link
                    href={`${url}#${advantageAnchor(kind)}`}
                    className="group flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-muted/60"
                  >
                    <AdvantageIcon kind={kind} className="h-10 w-10" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className="text-sm font-semibold text-card-foreground">{group.label}</span>
                        <span className="font-[family-name:var(--font-heading)] font-bold whitespace-nowrap text-card-foreground">
                          {group.value}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {kind === "later" ? group.text : group.titles.join(", ")}
                      </span>
                      {group.amount >= 1 && (
                        <span aria-hidden="true" className="mt-2 block h-2 rounded-full bg-muted">
                          <span
                            className={cn(
                              "block h-full min-w-2 rounded-full",
                              kind === "counted" ? "bg-primary" : "bg-accent/45",
                            )}
                            style={{ width: `${(group.amount / longest) * 100}%` }}
                          />
                        </span>
                      )}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </SpaceCard>
  )
}
