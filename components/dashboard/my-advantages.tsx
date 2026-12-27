import Link from "next/link"
import { SpaceCard } from "@/components/dashboard/space-card"
import { Button } from "@/components/ui/button"
import type { TaxReport } from "@/lib/fiscal/belgium/report-types"
import { formatCents, formatMoney } from "@/lib/formatMoney"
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

const count = (n: number) => `${n} avantage${n > 1 ? "s" : ""}`

/** What the advantages bring already, and what is still possible, as bars on one scale */
export function MyAdvantages({ simulationId, taxYear, savings, report }: MyAdvantagesProps) {
  const url = buildFolderUrl(simulationId, "avantages")
  if (!report) {
    return (
      <SpaceCard title="Mes avantages">
        <p className="text-sm text-muted-foreground">Ils s&apos;affichent ici dès que votre résultat est calculé.</p>
      </SpaceCard>
    )
  }

  const { now, later } = report.summary
  const total = savings.reduce((sum, { amount }) => sum + amount, 0)
  const isLocked = report.level !== "paid" && now.count + later.count > 0
  const possible = (max: number) => (max >= 1 ? `jusqu'à ${formatMoney(Math.floor(max))}` : "selon vos dépenses")
  const bars = [
    {
      label: "Déjà comptés",
      text: savings.map(({ title }) => title).join(", "),
      count: savings.length,
      amount: total,
      value: formatCents(total),
      color: "bg-primary",
    },
    {
      label: "Encore possibles",
      text: `${count(now.count)} pour votre déclaration ${taxYear}`,
      count: now.count,
      amount: now.max,
      value: possible(now.max),
      color: "bg-accent/35",
    },
    {
      label: `Possibles avant le 31 décembre ${later.payBefore}`,
      text: `${count(later.count)} pour votre déclaration ${later.filingYear}`,
      count: later.count,
      amount: later.max,
      value: possible(later.max),
      color: "bg-accent/35",
    },
  ].filter((bar) => bar.count > 0)
  const longest = Math.max(...bars.map((bar) => bar.amount), 1)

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
      {bars.length === 0 && (
        <p className="text-sm text-muted-foreground">Aucun avantage compté pour l&apos;instant.</p>
      )}
      <ul className="flex flex-col gap-5">
        {bars.map((bar) => (
          <li key={bar.label}>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className="font-medium text-card-foreground">{bar.label}</span>
              <span className="shrink-0 font-bold whitespace-nowrap text-card-foreground">{bar.value}</span>
            </div>
            {bar.amount >= 1 && (
              <div
                aria-hidden="true"
                className={cn("mt-2 h-3 min-w-2 rounded-r", bar.color)}
                style={{ width: `${(bar.amount / longest) * 100}%` }}
              />
            )}
            <p className="mt-1.5 text-xs text-muted-foreground">{bar.text}</p>
          </li>
        ))}
      </ul>
    </SpaceCard>
  )
}
