import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PRICES } from "@/lib/offers"
import { buildFolderUrl, readFolderTab } from "@/lib/resume-url"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Offres | Magifin" }

const euros = (price: number) => `${price}\u00A0€`

const OFFERS = [
  {
    name: "Compte gratuit",
    price: euros(0),
    period: "sans carte bancaire",
    features: [
      "Votre résultat estimé",
      "La liste des avantages que vous n'utilisez pas encore",
      "Un exemple complet, avec son montant",
      "Autant de simulations que vous voulez",
    ],
  },
  {
    name: "Une déclaration",
    price: euros(PRICES.declaration),
    period: "par déclaration, payé une seule fois",
    features: [
      "Tous vos avantages, avec leur montant",
      "Les conditions et la preuve à garder pour chacun",
      "Chaque ligne à recopier : partie, page, code et montant",
      "Vos documents gardés dans votre espace",
    ],
    isMain: true,
  },
  {
    name: "Magifin complet",
    price: `${euros(PRICES.year)} par an`,
    period: `ou ${euros(PRICES.month)} par mois, sans la déclaration`,
    features: [
      "Une déclaration incluse chaque année, avec l'abonnement annuel",
      "Votre budget et vos objectifs (en préparation)",
      "Vos placements et votre patrimoine (en préparation)",
    ],
  },
]

export default async function OffersPage({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const { simulationId, tab } = await searchParams
  const backUrl = typeof simulationId === "string" ? buildFolderUrl(simulationId, readFolderTab(tab)) : "/results"
  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-5xl px-6 py-10 sm:py-16">
        <Link
          href={backUrl}
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Revenir à mon résultat
        </Link>
        <h1 className="mt-8 font-[family-name:var(--font-heading)] text-3xl font-bold text-foreground text-balance sm:text-4xl">
          Débloquez votre guide pour compléter MyMinfin
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Simulez gratuitement, autant que vous voulez. Chaque déclaration complète se débloque à part. Le paiement n&apos;est pas encore ouvert. Ces prix peuvent encore changer avant le lancement.
        </p>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {OFFERS.map(({ name, price, period, features, isMain }) => (
            <section
              key={name}
              className={cn(
                "flex flex-col rounded-2xl border bg-card p-6 shadow-sm",
                isMain ? "border-2 border-primary" : "border-border",
              )}
            >
              <h2 className="font-semibold text-card-foreground">{name}</h2>
              <p className="mt-3 font-[family-name:var(--font-heading)] text-3xl font-bold text-primary">{price}</p>
              <p className="mt-1 text-sm text-muted-foreground">{period}</p>
              <ul className="mt-6 mb-8 space-y-3">
                {features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm text-card-foreground">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    {feature}
                  </li>
                ))}
              </ul>
              {price === euros(0) ? (
                <Button variant="outline" className="mt-auto" asChild>
                  <Link href={backUrl}>Continuer gratuitement</Link>
                </Button>
              ) : (
                <Button variant={isMain ? "default" : "outline"} className="mt-auto" disabled>
                  Bientôt disponible
                </Button>
              )}
            </section>
          ))}
        </div>
      </main>
    </div>
  )
}
