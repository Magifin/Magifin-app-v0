import Link from "next/link"
import { ArrowRight, Lock, PiggyBank } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Fold } from "@/components/ui/fold"
import { PartnerButton } from "@/components/results/partner-button"
import { Tag } from "@/components/results/tag"
import { UnlockCard } from "@/components/results/unlock-card"
import type { Opportunity, TaxReport } from "@/lib/fiscal/belgium/report-types"
import { buildResumeUrl } from "@/lib/resume-url"

interface ItemProps {
  item: Opportunity
  simulationId?: string
  isExample?: boolean
}

function OpenItem({ item, simulationId, isExample }: ItemProps) {
  const { gain, why, todo, proof, stepId } = item.details!
  return (
    <Fold
      defaultOpen={isExample}
      title={
        <>
          {item.title}
          {isExample && <span className="block text-xs font-normal text-muted-foreground">Votre exemple gratuit</span>}
        </>
      }
      aside={<span className="max-w-[45%] text-right text-sm font-semibold text-accent">{gain}</span>}
    >
      <div className="max-w-2xl space-y-3 pb-5 text-sm leading-relaxed text-muted-foreground">
        <p>{why}</p>
        <p>
          <strong className="text-card-foreground">À faire :</strong> {todo}
        </p>
        <p>
          <strong className="text-card-foreground">Preuve à garder :</strong> {proof}
        </p>
        {item.when === "now" && stepId && (
          <Button asChild>
            <Link href={buildResumeUrl(stepId, simulationId)}>
              C&apos;est mon cas
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        )}
        {item.isPartner && <PartnerButton source={item.id} />}
      </div>
    </Fold>
  )
}

const LockedItem = ({ title }: { title: string }) => (
  <p className="flex min-h-14 items-center justify-between gap-4 py-3">
    <span className="font-semibold text-card-foreground">{title}</span>
    <span className="flex items-center gap-2 text-sm text-muted-foreground">
      <Lock className="h-4 w-4 shrink-0" aria-hidden />
      Verrouillé
    </span>
  </p>
)

const Heading = ({ title, tag }: { title: string; tag?: React.ReactNode }) => (
  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
    <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">{title}</h2>
    {tag}
  </div>
)

const listClass = "mt-3 divide-y divide-border border-y border-border"

interface OpportunityListProps {
  report: TaxReport
  taxYear: number
  simulationId?: string
}

/** The advantages that the answers do not use yet, for someone with an account */
export function OpportunityList({ report, taxYear, simulationId }: OpportunityListProps) {
  const { opportunities, summary, level, hiddenCount, unlockedYears, guide } = report
  const { payBefore, filingYear } = summary.later
  const isFree = level === "free"
  const now = opportunities.filter((item) => item.when === "now")
  const later = opportunities.filter((item) => item.when === "later")
  const isThisYear = filingYear === taxYear

  return (
    <div className="space-y-10">
      <section>
        <Heading title="Pour cette déclaration" tag={now.length > 0 && <Tag tone="check">À vérifier</Tag>} />
        {now.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Magifin ne trouve plus d&apos;avantage oublié dans vos réponses.
          </p>
        ) : (
          <ul className={listClass}>
            {now.map((item) => (
              <li key={item.id}>
                {item.details ? (
                  <OpenItem item={item} simulationId={simulationId} isExample={isFree} />
                ) : (
                  <LockedItem title={item.title} />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {isFree && (
        <UnlockCard
          title="Découvrez tous vos avantages"
          text={
            guide.status === "unavailable"
              ? "Le montant, les conditions et la preuve de chacun."
              : "Le montant, les conditions et la preuve de chacun, puis votre guide pour compléter MyMinfin."
          }
          taxYear={taxYear}
          unlockedYears={unlockedYears}
          simulationId={simulationId}
          tab="avantages"
        />
      )}

      {later.length + hiddenCount > 0 && (
        <section>
          <Heading
            title={isThisYear ? `À faire avant le 31 décembre ${payBefore}` : "Pour payer moins l'année prochaine"}
            tag={later.some((item) => item.isPartner) && <Tag tone="partner">Partenaire</Tag>}
          />
          <p className="mt-1 text-sm text-muted-foreground">
            {isThisYear
              ? "Un versement fait à temps compte encore pour cette déclaration."
              : `Un versement avant le 31 décembre ${payBefore} compte pour la déclaration ${filingYear}.`}
          </p>
          <ul className={listClass}>
            {later.map((item) => (
              <li key={item.id}>
                {item.details ? (
                  <OpenItem item={item} simulationId={simulationId} />
                ) : (
                  <p className="py-4 font-semibold text-card-foreground">{item.title}</p>
                )}
              </li>
            ))}
            {hiddenCount > 0 && (
              <li className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                <Lock className="h-4 w-4 shrink-0" aria-hidden />
                {hiddenCount === 1 ? "1 autre idée" : `${hiddenCount} autres idées`}, avec la déclaration débloquée
              </li>
            )}
          </ul>
          {later.some((item) => item.isPartner) && (
            <div className="mt-5 flex flex-col items-start gap-5 rounded-2xl border border-border p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/15 text-primary">
                  <PiggyBank className="h-5 w-5" aria-hidden />
                </span>
                <div className="max-w-md">
                  <p className="font-[family-name:var(--font-heading)] font-bold text-foreground">
                    Épargnez et payez moins d&apos;impôt
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Assurances Maron, partenaire de Magifin, vous présente les produits d&apos;épargne pension et
                    d&apos;épargne à long terme.
                  </p>
                </div>
              </div>
              <PartnerButton source={isFree ? "folder_free" : "folder_paid"} isMain />
            </div>
          )}
        </section>
      )}
    </div>
  )
}
