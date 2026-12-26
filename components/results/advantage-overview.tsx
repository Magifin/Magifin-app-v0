import { formatMoney } from "@/lib/formatMoney"
import type { AdvantageSummary } from "@/lib/fiscal/belgium/report-types"

/** What the advantages are worth: read from a document, filled in, and still possible */
export function AdvantageOverview({ summary }: { summary: AdvantageSummary }) {
  const { fromDocuments, fromAnswers, now, later } = summary
  const possible = Math.floor(now.max + later.max)
  const parts = [
    { label: "Lu dans vos documents", value: fromDocuments, color: "bg-primary" },
    { label: "Ajouté par vos réponses", value: fromAnswers, color: "bg-accent" },
    { label: "Pas encore utilisé, maximum", value: possible, color: "bg-accent/25" },
  ]
  if (parts.every((part) => part.value < 1)) return null

  return (
    <section className="mb-6 rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="font-[family-name:var(--font-heading)] font-bold text-card-foreground">Vos avantages fiscaux</h2>
      <div aria-hidden="true" className="mt-4 flex h-3 gap-1">
        {parts
          .filter((part) => part.value >= 1)
          .map((part) => (
            <div
              key={part.label}
              className={`min-w-3 rounded-full ${part.color}`}
              style={{ flexGrow: part.value, flexBasis: 0 }}
            />
          ))}
      </div>
      <dl className="mt-4 grid gap-4 sm:grid-cols-3">
        {parts.map((part) => (
          <div key={part.label}>
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${part.color}`} />
              {part.label}
            </dt>
            <dd className="mt-1 font-[family-name:var(--font-heading)] text-xl font-bold text-card-foreground">
              {formatMoney(part.value)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
