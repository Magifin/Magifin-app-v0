import Link from "next/link"
import { Lightbulb } from "lucide-react"
import type { Simulation } from "@/lib/supabase/types"
import { buildOffersUrl } from "@/lib/offers"
import { buildFolderUrl } from "@/lib/resume-url"
import { useTaxResult } from "@/lib/use-tax-result"

const MAX_HINTS = 3

/** A few advantages to look at, and the paid offer that shows all of them */
export function AdvantageHints({ simulation }: { simulation: Simulation }) {
  const { report } = useTaxResult(simulation.wizard_answers)
  const hints = (report?.opportunities ?? []).slice(0, MAX_HINTS)

  return (
    <div className="rounded-xl border border-primary/20 bg-primary/5 p-5">
      {hints.length > 0 && (
        <>
          <p className="font-medium text-foreground">Pas encore utilisés dans vos réponses</p>
          <ul className="mt-2 mb-5 space-y-2">
            {hints.map(({ id, title }) => (
              <li key={id} className="flex items-start gap-2 text-sm text-foreground">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                {title}
              </li>
            ))}
          </ul>
        </>
      )}
      {report?.level !== "paid" && (
        <>
          <p className="font-medium text-foreground">Débloquez toute votre déclaration</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Chaque avantage avec son montant, sa preuve et quoi faire.
          </p>
          <Link
            href={buildOffersUrl({ simulationId: simulation.id })}
            className="mt-3 mr-5 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Voir les offres
          </Link>
        </>
      )}
      <Link
        href={buildFolderUrl(simulation.id)}
        className="mt-3 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Voir mes résultats
      </Link>
    </div>
  )
}
