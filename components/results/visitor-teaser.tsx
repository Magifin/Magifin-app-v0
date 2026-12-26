import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { AdvantageSummary } from "@/lib/fiscal/belgium/report-types"
import { formatMoney } from "@/lib/formatMoney"
import { LOGIN_URL, SIGN_UP_URL } from "@/lib/offers"
import { track } from "@/lib/track"

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`
const upTo = (value: number) => (value >= 1 ? `, jusqu'à ${formatMoney(Math.floor(value))}` : "")

/** Opens an account, or the one that already exists */
export function AccountButtons({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-5">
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

/** How much a visitor still leaves unused. Which advantages these are, only an account shows. */
export function VisitorTeaser({ summary: { now, later }, taxYear }: { summary: AdvantageSummary; taxYear: number }) {
  const hasIdeas = now.count + later.count > 0
  return (
    <section className="rounded-2xl border border-accent/40 bg-accent/10 p-6 sm:p-8">
      <h2 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-balance text-foreground">
        {hasIdeas ? "Vous pouvez encore réduire votre impôt" : "Gardez ce résultat"}
      </h2>
      {hasIdeas ? (
        <ul className="mt-3 space-y-1.5 text-foreground">
          {now.count > 0 && (
            <li>
              <strong>{plural(now.count, "avantage")}</strong> à vérifier pour la déclaration {taxYear}
              {upTo(now.max)}
            </li>
          )}
          {later.count > 0 && (
            <li>
              <strong>{plural(later.count, "idée")}</strong> à suivre avant le 31 décembre {later.payBefore}
              {upTo(later.max)}
            </li>
          )}
        </ul>
      ) : (
        <p className="mt-3 text-foreground">Votre espace garde votre simulation et vos réponses.</p>
      )}
      <div className="mt-6">
        <AccountButtons label={hasIdeas ? "Voir mes avantages" : "Créer mon espace gratuit"} />
      </div>
      <p className="mt-3 text-sm text-foreground">Compte gratuit, sans carte bancaire. Votre résultat est gardé.</p>
    </section>
  )
}
