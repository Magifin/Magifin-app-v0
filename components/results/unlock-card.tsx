import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PRICES, buildOffersUrl, describeUnlocked } from "@/lib/offers"
import type { FolderTab } from "@/lib/resume-url"

interface UnlockCardProps {
  title: string
  text: string
  taxYear: number
  /** The declarations this account has paid for */
  unlockedYears?: number[]
  simulationId?: string
  /** The tab it stands on, to come back to */
  tab?: FolderTab
}

/** The paid offer, placed exactly where someone meets the limit of what they have unlocked */
export function UnlockCard({ title, text, taxYear, unlockedYears = [], simulationId, tab }: UnlockCardProps) {
  const context = { simulationId, tab, taxYear }
  const isUpgrade = unlockedYears.length > 0
  return (
    <section className="flex flex-col gap-5 rounded-2xl border-2 border-primary bg-accent/10 p-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="max-w-md">
        <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">
          {isUpgrade ? `Débloquez aussi votre déclaration ${taxYear}` : title}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-foreground">{text}</p>
        {isUpgrade && <p className="mt-2 text-sm text-foreground">{describeUnlocked(unlockedYears)}</p>}
      </div>
      <div className="flex shrink-0 flex-col gap-2 text-center">
        <Button size="lg" asChild>
          <Link href={buildOffersUrl({ ...context, offer: "declaration" })}>
            Débloquer pour {PRICES.declaration}&nbsp;€
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
        <p className="text-xs text-foreground">Payé une seule fois, sans abonnement</p>
        {isUpgrade && (
          <Button size="lg" variant="outline" className="mt-2" asChild>
            <Link href={buildOffersUrl({ ...context, offer: "year" })}>
              Passer à l&apos;abonnement, {PRICES.year}&nbsp;€ par an
            </Link>
          </Button>
        )}
      </div>
    </section>
  )
}
