import Link from "next/link"
import { ArrowRight, Check, Lock } from "lucide-react"
import { AdvantageRow } from "@/components/results/advantage-row"
import { Button } from "@/components/ui/button"
import { getAdvantageGroups } from "@/lib/advantage-groups"
import { FREE_DOCUMENTS } from "@/lib/documents"
import type { TaxReport } from "@/lib/fiscal/belgium/report-types"
import { LOGIN_URL, PRICES, SIGN_UP_URL, buildOffersUrl } from "@/lib/offers"
import { track } from "@/lib/track"
import { cn } from "@/lib/utils"

/** Opens an account, or the one that already exists */
function AccountButtons({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
      <Button size="lg" asChild onClick={() => track("click_create_space")}>
        <Link href={SIGN_UP_URL}>
          {label}
          <ArrowRight className="ml-2 h-4 w-4" />
        </Link>
      </Button>
      <Link href={LOGIN_URL} className="text-sm font-medium text-primary underline underline-offset-4">
        J&apos;ai déjà un compte
      </Link>
    </div>
  )
}

interface VisitorAdvantagesProps {
  report: TaxReport
  taxYear: number
}

/** What a visitor has already, and what is still possible for this declaration and the next one */
export function VisitorAdvantages({ report, taxYear }: VisitorAdvantagesProps) {
  const { counted, now, later } = getAdvantageGroups(report, [], taxYear)
  const longest = Math.max(counted.amount, now.amount, later.amount, 1)
  const { filingYear } = report.summary.later
  const hasIdeas = now.count + later.count > 0
  const rows = [
    { kind: "counted", group: counted, text: `Dans votre déclaration ${taxYear}`, isShown: counted.amount >= 1 },
    { kind: "now", group: now, text: now.text, isShown: now.count > 0 },
    {
      kind: "later",
      group: { ...later, label: filingYear === taxYear ? "À préparer cette année" : `Pour l'année prochaine, ${filingYear}` },
      text: later.text,
      isShown: later.count > 0,
    },
  ] as const
  const shown = rows.filter((row) => row.isShown)

  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-balance text-card-foreground">
        {hasIdeas ? "Vous pouvez encore payer moins d'impôt" : "Gardez ce résultat"}
      </h2>
      {shown.length > 0 && (
        <ul className="mt-5 space-y-5">
          {shown.map(({ kind, group, text }) => (
            <li key={kind} className="flex items-center gap-3">
              <AdvantageRow kind={kind} group={group} text={text} longest={longest} />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 border-t border-border pt-5">
        <AccountButtons label={hasIdeas ? "Voir mes avantages" : "Créer mon compte gratuit"} />
        <p className="mt-3 text-sm text-muted-foreground">
          Compte gratuit, sans carte bancaire. Votre résultat est gardé.
        </p>
      </div>
    </section>
  )
}

/** How many advantages stay closed for a visitor, next to the one that is open */
export function LockedAdvantages({ report, taxYear }: VisitorAdvantagesProps) {
  const { filingYear } = report.summary.later
  const groups = [
    { count: report.summary.now.count, text: `pour votre déclaration ${taxYear}` },
    { count: report.hiddenCount, text: filingYear === taxYear ? "à préparer cette année" : `pour l'année prochaine, ${filingYear}` },
  ].filter(({ count }) => count > 0)
  const total = groups.reduce((sum, { count }) => sum + count, 0)
  if (total === 0) return null

  return (
    <section className="flex flex-col rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">
        {total > 1 ? `Vos ${total} autres avantages` : "Un autre avantage possible"}
      </h2>
      <ul className="mt-4 flex flex-1 flex-col divide-y divide-border border-y border-border">
        {groups.map(({ count, text }) => (
          <li key={text} className="flex flex-1 items-center gap-3 py-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
              <Lock className="h-4 w-4" aria-hidden />
            </span>
            <span className="text-sm text-muted-foreground">
              <strong className="block text-base text-card-foreground">
                {count} avantage{count > 1 && "s"}
              </strong>
              {text}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
        {report.summary.now.count > 0
          ? `Le compte gratuit vous montre ceux à vérifier pour ${taxYear}, avec un exemple complet.`
          : "Le compte gratuit garde votre résultat. La déclaration débloquée les montre en détail."}
      </p>
      <Button
        variant="outline"
        className="mt-5 border-primary text-primary hover:text-primary"
        asChild
        onClick={() => track("click_create_space")}
      >
        <Link href={SIGN_UP_URL}>Les découvrir gratuitement</Link>
      </Button>
    </section>
  )
}

/** The way from this first result to a declaration that is sent, and what each step costs */
export function NextStages({ report, taxYear }: VisitorAdvantagesProps) {
  const stages = [
    { title: "Votre estimation", price: "Fait", items: ["Votre résultat", ...(report.pensionExample ? ["Un avantage calculé pour vous"] : [])] },
    {
      title: "Votre compte",
      price: "Gratuit",
      items: ["Les avantages encore possibles pour vous", "Le calcul, étape par étape", `Vos réponses et ${FREE_DOCUMENTS} documents gardés`],
    },
    {
      title: `Votre déclaration ${taxYear}`,
      price: `${PRICES.declaration}\u00A0€`,
      items: ["Le montant et la preuve de chaque avantage", "Votre déclaration finale préparée, ligne par ligne"],
    },
  ]
  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">
          De votre estimation à votre déclaration
        </h2>
        <Link
          href={buildOffersUrl({ taxYear })}
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Comparer les offres
        </Link>
      </div>
      <ol className="mt-6 sm:grid sm:grid-cols-3">
        {stages.map(({ title, price, items }, index) => {
          const isDone = index === 0
          const isNext = index === 1
          return (
            <li key={title} className="relative flex gap-4 sm:flex-col sm:items-center">
              {/* The line shows how far the person is: the first part is behind them */}
              <div aria-hidden className="flex flex-col items-center">
                <span
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                    isDone && "bg-primary text-primary-foreground",
                    isNext && "border-2 border-primary text-primary",
                    !isDone && !isNext && "bg-muted text-muted-foreground",
                  )}
                >
                  {isDone ? <Check className="h-5 w-5" /> : index + 1}
                </span>
                {index < stages.length - 1 && (
                  <span
                    className={cn(
                      "w-1 flex-1 sm:absolute sm:top-[1.125rem] sm:left-[calc(50%+1.75rem)] sm:h-1 sm:w-[calc(100%-3.5rem)] sm:rounded-full",
                      isDone ? "bg-primary" : "bg-muted",
                    )}
                  />
                )}
              </div>
              {/* Titles stand under their circle. The lists keep one straight edge, which is easier to read. */}
              <div className="flex flex-1 flex-col items-start pb-8 sm:items-center sm:px-3 sm:pb-0">
                <h3 className="font-bold text-card-foreground">{title}</h3>
                <p className="text-sm font-semibold text-accent">{price}</p>
                <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                  {items.map((item) => (
                    <li key={item} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>
                {isNext && (
                  <Button className="mt-5" asChild onClick={() => track("click_create_space")}>
                    <Link href={SIGN_UP_URL}>
                      Créer mon compte gratuit
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
