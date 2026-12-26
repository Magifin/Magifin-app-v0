import Link from "next/link"
import { ArrowRight, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { AdvantageSummary } from "@/lib/fiscal/belgium/report-types"
import { formatMoney } from "@/lib/formatMoney"
import { SIGN_UP_URL } from "@/lib/offers"

const plural = (count: number) => `${count} avantage${count > 1 ? "s" : ""}`

interface VisitorTeaserProps {
  summary: AdvantageSummary
  taxYear: number
  onSignUp: () => void
}

/** How much a visitor still leaves unused. Which advantages these are, only an account shows. */
export function VisitorTeaser({ summary: { now, later }, taxYear, onSignUp }: VisitorTeaserProps) {
  const count = now.count + later.count
  if (count === 0) return null
  const max = Math.floor(now.max + later.max)
  const upTo = (value: number) => (value >= 1 ? `, jusqu'à ${formatMoney(Math.floor(value))}` : "")

  return (
    <section className="mb-6 grid gap-6 rounded-2xl bg-primary p-6 text-primary-foreground sm:grid-cols-2 sm:p-8">
      <div>
        <h2 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-balance">
          {max >= 1
            ? `Jusqu'à ${formatMoney(max)} que vous n'utilisez pas encore`
            : `${plural(count)} que vous n'utilisez pas encore`}
        </h2>
        <ul className="mt-4 space-y-2 text-sm leading-relaxed text-primary-foreground/90">
          {now.count > 0 && (
            <li>
              <strong>{plural(now.count)}</strong> à vérifier pour la déclaration {taxYear}
              {upTo(now.max)}
            </li>
          )}
          {later.count > 0 && (
            <li>
              <strong>{plural(later.count)}</strong> à prendre avant le 31 décembre {later.payBefore}, pour la
              déclaration {later.filingYear}
              {upTo(later.max)}
            </li>
          )}
        </ul>
        {max >= 1 && (
          <p className="mt-4 text-xs leading-relaxed text-primary-foreground/80">
            Maximum légal, calculé avec vos réponses. Le montant exact dépend de ce que vous payez.
          </p>
        )}
      </div>
      <div className="flex flex-col justify-center gap-4 rounded-xl bg-primary-foreground/10 p-5">
        <ul className="space-y-2 text-sm">
          {[
            `La liste de vos avantages`,
            "Un exemple complet, avec son montant",
            "Votre simulation gardée pour l'année prochaine",
          ].map((text) => (
            <li key={text} className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0" />
              {text}
            </li>
          ))}
        </ul>
        <Button variant="secondary" size="lg" asChild onClick={onSignUp}>
          <Link href={SIGN_UP_URL}>
            Voir mes avantages
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
        <p className="text-center text-xs text-primary-foreground/80">Compte gratuit, sans carte bancaire.</p>
      </div>
    </section>
  )
}
