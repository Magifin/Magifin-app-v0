import { ADVANTAGE_COLORS } from "@/lib/advantage-groups"
import { formatMoney } from "@/lib/formatMoney"
import type { AdvantageSummary } from "@/lib/fiscal/belgium/report-types"

/** What the advantages are worth: read from a document, filled in, and still possible this year or next year */
export function AdvantageOverview({ summary, taxYear }: { summary: AdvantageSummary; taxYear: number }) {
  const { fromDocuments, fromAnswers, now, later } = summary
  const parts = [
    { label: "Lu dans vos documents", value: fromDocuments, color: ADVANTAGE_COLORS.counted },
    { label: "Ajouté par vos réponses", value: fromAnswers, color: "bg-possible" },
    { label: `Encore possible pour ${taxYear}, maximum`, value: Math.floor(now.max), color: ADVANTAGE_COLORS.now },
    {
      label: `À préparer pour ${later.filingYear}, maximum`,
      value: Math.floor(later.max),
      color: ADVANTAGE_COLORS.later,
    },
  ].filter((part) => part.value >= 1)
  if (parts.length === 0) return null

  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="font-[family-name:var(--font-heading)] font-bold text-card-foreground">Vos avantages fiscaux</h2>
      <div aria-hidden="true" className="mt-4 flex h-3 gap-1">
        {parts.map((part) => (
          <div
            key={part.label}
            className={`min-w-3 rounded-full ${part.color}`}
            style={{ flexGrow: part.value, flexBasis: 0 }}
          />
        ))}
      </div>
      <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-4">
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
