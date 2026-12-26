import Link from "next/link"
import { Lightbulb } from "lucide-react"
import type { Simulation } from "@/lib/supabase/types"
import { getTips } from "@/lib/tips"
import { useFiscalRules } from "@/lib/wizard/use-fiscal-rules"

const MAX_HINTS = 3

/** A few advantages to look at, and the paid offer that will show all of them */
export function AdvantageHints({ simulation }: { simulation: Simulation }) {
  const rules = useFiscalRules(simulation.tax_year)
  const hints = [
    ...(simulation.tax_result.suggestions ?? []).map(({ id, label }) => ({ id, title: label })),
    ...getTips(simulation.wizard_answers, rules),
  ].slice(0, MAX_HINTS)

  return (
    <div className="rounded-xl border border-primary/20 bg-primary/5 p-5">
      {hints.length > 0 && (
        <>
          <p className="font-medium text-foreground">Des pistes pour vous</p>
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
      <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
        Voyez tous vos avantages et toutes vos optimisations
        <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground">Bientôt</span>
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        L&apos;offre complète montrera ce que nous avons trouvé pour vous, combien vous pouvez gagner et quoi faire.
      </p>
      <Link
        href={`/results?simulationId=${simulation.id}`}
        className="mt-3 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Voir mon résultat actuel
      </Link>
    </div>
  )
}
