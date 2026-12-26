import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PRICES, buildOffersUrl } from "@/lib/offers"
import type { FolderTab } from "@/lib/resume-url"

interface UnlockCardProps {
  title: string
  text: string
  simulationId?: string
  /** The tab it stands on, to come back to */
  tab?: FolderTab
}

/** The paid offer, placed exactly where someone meets the limit of the free account */
export function UnlockCard({ title, text, simulationId, tab }: UnlockCardProps) {
  return (
    <section className="flex flex-col gap-5 rounded-2xl border-2 border-primary bg-accent/10 p-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="max-w-md">
        <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-foreground">{text}</p>
      </div>
      <div className="flex shrink-0 flex-col gap-2 text-center">
        <Button size="lg" asChild>
          <Link href={buildOffersUrl(simulationId, tab)}>
            Débloquer pour {PRICES.declaration}&nbsp;€
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
        <p className="text-xs text-foreground">Payé une seule fois, sans abonnement</p>
      </div>
    </section>
  )
}
