import Link from "next/link"
import { ArrowRight, Lock, PiggyBank } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Fold } from "@/components/ui/fold"
import { RequestButton } from "@/components/insurance/request-button"
import { AdvantageSection } from "@/components/results/advantage-section"
import { PartnerTag } from "@/components/results/tag"
import { UnlockCard } from "@/components/results/unlock-card"
import { getAdvantageGroups } from "@/lib/advantage-groups"
import type { Opportunity, TaxReport } from "@/lib/fiscal/belgium/report-types"
import { isInsuranceProduct } from "@/lib/insurance-request"
import { buildResumeUrl } from "@/lib/resume-url"

interface ItemProps {
  item: Opportunity
  simulationId?: string
  isExample?: boolean
}

const ItemTitle = ({ item }: { item: Opportunity }) => (
  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
    {item.title}
    {item.isPartner && <PartnerTag />}
  </span>
)

function OpenItem({ item, simulationId, isExample }: ItemProps) {
  const { gain, why, conditions, todo, proof, stepId, topicId } = item.details!
  return (
    <Fold
      defaultOpen={isExample}
      title={
        <>
          <ItemTitle item={item} />
          {isExample && <span className="block text-xs font-normal text-muted-foreground">Votre exemple gratuit</span>}
        </>
      }
      aside={<span className="max-w-[45%] text-right text-sm font-semibold text-accent">{gain}</span>}
    >
      <div className="max-w-2xl space-y-3 pb-5 text-sm leading-relaxed text-muted-foreground">
        <p>{why}</p>
        <p>
          <strong className="text-card-foreground">Conditions :</strong> {conditions}
        </p>
        <p>
          <strong className="text-card-foreground">À faire :</strong> {todo}
        </p>
        <p>
          <strong className="text-card-foreground">Preuve à garder :</strong> {proof}
        </p>
        {item.when === "now" && stepId && (
          <Button asChild>
            <Link href={buildResumeUrl(stepId, simulationId, undefined, topicId)}>
              C&apos;est mon cas
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        )}
        {isInsuranceProduct(item.id) && <RequestButton product={item.id} />}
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

interface OpportunityListProps {
  report: TaxReport
  taxYear: number
  simulationId?: string
}

/** The advantages that the answers do not use yet, for someone with an account */
export function OpportunityList({ report, taxYear, simulationId }: OpportunityListProps) {
  const { opportunities, level, hiddenCount, unlockedYears, guide } = report
  const groups = getAdvantageGroups(report, [], taxYear)
  const isFree = level === "free"
  const now = opportunities.filter((item) => item.when === "now")
  const later = opportunities.filter((item) => item.when === "later")
  const partnerProduct = later.map((item) => item.id).find(isInsuranceProduct)

  return (
    <div className="space-y-6">
      <AdvantageSection kind="now" group={groups.now}>
        {now.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            Magifin ne trouve plus d&apos;avantage oublié dans vos réponses.
          </p>
        ) : (
          <ul className="divide-y divide-border">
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
      </AdvantageSection>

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
        <div className="space-y-6">
          <AdvantageSection kind="later" group={groups.later}>
            <ul className="divide-y divide-border">
            {later.map((item) => (
              <li key={item.id}>
                {item.details ? (
                  <OpenItem item={item} simulationId={simulationId} />
                ) : (
                  <p className="py-4 font-semibold text-card-foreground">
                    <ItemTitle item={item} />
                  </p>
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
          </AdvantageSection>
          {partnerProduct && (
            <div className="flex flex-col items-start gap-5 rounded-2xl border border-border bg-card p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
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
              <RequestButton product={partnerProduct} isMain />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
