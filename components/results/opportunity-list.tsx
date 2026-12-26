import Link from "next/link"
import { ArrowRight, ExternalLink, Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { Opportunity, TaxReport } from "@/lib/fiscal/belgium/report-types"
import { formatMoney } from "@/lib/formatMoney"
import { OFFERS_URL, PARTNER_URL } from "@/lib/offers"
import { buildResumeUrl } from "@/lib/resume-url"
import { track } from "@/lib/track"

function OpenItem({ item, simulationId }: { item: Opportunity; simulationId?: string }) {
  const { gain, why, todo, proof, stepId, isInsurance } = item.details!
  return (
    <li className="rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-semibold text-card-foreground">{item.title}</h3>
        <p className="font-semibold text-accent">{gain}</p>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{why}</p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-card-foreground">À faire</dt>
          <dd className="mt-1 text-muted-foreground">{todo}</dd>
        </div>
        <div>
          <dt className="font-medium text-card-foreground">Preuve à garder</dt>
          <dd className="mt-1 text-muted-foreground">{proof}</dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {item.when === "now" && stepId && (
          <Button size="sm" asChild>
            <Link href={buildResumeUrl(stepId, simulationId)}>
              C&apos;est mon cas, ajouter
              <ArrowRight className="ml-2 h-3.5 w-3.5" />
            </Link>
          </Button>
        )}
        {isInsurance && (
          <>
            <Button
              size="sm"
              variant="outline"
              asChild
              onClick={() => track("click_insurance_cta", { source: item.id })}
            >
              <a href={PARTNER_URL} target="_blank" rel="noopener noreferrer">
                Demander une offre à Maron
                <ExternalLink className="ml-2 h-3.5 w-3.5" />
              </a>
            </Button>
            <span className="text-xs text-muted-foreground">Assurances Maron est partenaire de Magifin.</span>
          </>
        )}
      </div>
    </li>
  )
}

function LockedItem({ item }: { item: Opportunity }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-dashed border-border bg-muted/30 p-5">
      <h3 className="font-semibold text-card-foreground">{item.title}</h3>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Lock className="h-4 w-4 shrink-0" />
        Montant, conditions et preuve
      </p>
    </li>
  )
}

interface OpportunityListProps {
  report: TaxReport
  taxYear: number
  simulationId?: string
}

/** The advantages that the answers do not use yet, for someone with an account */
export function OpportunityList({ report, taxYear, simulationId }: OpportunityListProps) {
  const { opportunities, summary, level } = report
  const { payBefore, filingYear, max } = summary.later
  const groups = [
    {
      when: "now",
      title: "À vérifier pour cette déclaration",
      text: "Beaucoup de personnes oublient ces avantages. Ajoutez ceux qui vous concernent : votre résultat change tout de suite.",
    },
    {
      when: "later",
      title: filingYear === taxYear ? `À faire avant le 31 décembre ${payBefore}` : "Pour payer moins l'année prochaine",
      text: `${max >= 1 ? `Jusqu'à ${formatMoney(Math.floor(max))} en moins. ` : ""}${
        filingYear === taxYear
          ? "Un versement fait à temps compte encore pour cette déclaration."
          : `Un versement avant le 31 décembre ${payBefore} compte pour la déclaration ${filingYear}. Il ne change pas le résultat ci-dessus.`
      }`,
    },
  ]
  const isAnyLocked = opportunities.some((item) => !item.details)
  if (opportunities.length === 0) return null

  return (
    <div className="mb-6 space-y-8">
      {groups.map(({ when, title, text }) => {
        const items = opportunities.filter((item) => item.when === when)
        if (items.length === 0) return null
        return (
          <section key={when}>
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-foreground">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            <ul className="mt-4 space-y-3">
              {items.map((item) =>
                item.details ? (
                  <OpenItem key={item.id} item={item} simulationId={simulationId} />
                ) : (
                  <LockedItem key={item.id} item={item} />
                ),
              )}
            </ul>
          </section>
        )
      })}
      {level === "free" && isAnyLocked && <UnlockBanner taxYear={taxYear} guide={report.guide} />}
    </div>
  )
}

/** What the paid offer adds. It only promises the filing guide for a year that has one. */
export function UnlockBanner({ taxYear, guide }: { taxYear: number; guide: TaxReport["guide"] }) {
  return (
    <section className="flex flex-col gap-5 rounded-2xl bg-primary p-6 text-primary-foreground sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold">
          Débloquez toute votre déclaration {taxYear}
        </h2>
        <p className="mt-1 max-w-md text-sm leading-relaxed text-primary-foreground/90">
          Chaque avantage avec son montant et sa preuve
          {guide.status === "locked" &&
            `, et vos ${guide.lineCount} lignes prêtes à recopier : partie, page, code et montant`}
          .
        </p>
      </div>
      <Button variant="secondary" className="shrink-0" asChild>
        <Link href={OFFERS_URL}>
          Voir les offres
          <ArrowRight className="ml-2 h-4 w-4" />
        </Link>
      </Button>
    </section>
  )
}
