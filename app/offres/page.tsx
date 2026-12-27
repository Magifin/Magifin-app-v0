import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft, Check } from "lucide-react"
import { ShowInMenu } from "@/components/dashboard/show-in-menu"
import { Button } from "@/components/ui/button"
import { FREE_DOCUMENTS } from "@/lib/documents"
import { FILING_GUIDE_YEARS, SUPPORTED_TAX_YEARS } from "@/lib/fiscal/tax-year"
import { PRICES, describeUnlocked } from "@/lib/offers"
import { buildFolderUrl, readFolderTab } from "@/lib/resume-url"
import { getUnlockedYears } from "@/lib/supabase/access"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Offres | Magifin" }

const euros = (price: number) => `${price}\u00A0€`

const OFFERS = [
  {
    id: "free",
    name: "Compte gratuit",
    price: euros(0),
    period: "sans carte bancaire",
    features: [
      "Votre résultat estimé",
      "La liste des avantages que vous n'utilisez pas encore",
      "Un exemple complet, avec son montant",
      "Autant de simulations que vous voulez",
      "La lecture de votre déclaration MyMinfin et de vos fiches fiscales",
      `${FREE_DOCUMENTS} fichiers gardés : votre déclaration et ${FREE_DOCUMENTS - 1} autres`,
    ],
  },
  {
    id: "declaration",
    name: "Une déclaration",
    price: euros(PRICES.declaration),
    period: "par déclaration, payé une seule fois",
    features: [
      "Tous vos avantages, avec leur montant",
      "Les conditions et la preuve à garder pour chacun",
      "Chaque ligne à recopier : partie, page, code et montant",
      "Vos documents gardés dans votre espace, jusqu'à 100 fichiers",
    ],
  },
  {
    id: "year",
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
  const { simulationId, tab, taxYear, offer } = await searchParams
  const backUrl = typeof simulationId === "string" ? buildFolderUrl(simulationId, readFolderTab(tab)) : "/results"
  const year = SUPPORTED_TAX_YEARS.find((supported) => String(supported) === taxYear)
  const unlockedYears = (await getUnlockedYears()) ?? []
  // Someone who already paid chooses between this declaration and the subscription
  const isUpgrade = year !== undefined && unlockedYears.length > 0 && !unlockedYears.includes(year)
  const offers = isUpgrade
    ? OFFERS.filter(({ id }) => id !== "free").map((item) =>
        item.id === "declaration" ? { ...item, name: `Déclaration ${year}` } : item,
      )
    : OFFERS
  const mainId = offer === "year" ? "year" : "declaration"
  return (
    <div className="min-h-screen bg-background">
      {typeof simulationId === "string" && <ShowInMenu simulationId={simulationId} />}
      <main className="mx-auto max-w-5xl px-6 py-10 sm:py-16">
        <Link
          href={backUrl}
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Revenir à mon résultat
        </Link>
        <h1 className="mt-8 font-[family-name:var(--font-heading)] text-3xl font-bold text-foreground text-balance sm:text-4xl">
          {isUpgrade ? `Débloquez votre déclaration ${year}` : "Débloquez votre guide pour compléter MyMinfin"}
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          {isUpgrade
            ? `${describeUnlocked(unlockedYears)} Payez seulement celle-ci, ou prenez l'abonnement annuel avec une déclaration incluse chaque année.`
            : "Simulez gratuitement, autant que vous voulez. Chaque déclaration complète se débloque à part."}{" "}
          Le paiement n&apos;est pas encore ouvert. Ces prix peuvent encore changer avant le lancement.
        </p>
        {year !== undefined && !FILING_GUIDE_YEARS.includes(year) && (
          <p className="mt-3 max-w-2xl text-sm text-foreground">
            Pour la déclaration {year}, les lignes à recopier seront ajoutées dès que Magifin aura vérifié le formulaire
            officiel de cette année.
          </p>
        )}

        <div className={cn("mt-10 grid gap-6", isUpgrade ? "max-w-3xl md:grid-cols-2" : "md:grid-cols-3")}>
          {offers.map(({ id, name, price, period, features }) => (
            <section
              key={id}
              className={cn(
                "flex flex-col rounded-2xl border bg-card p-6 shadow-sm",
                id === mainId ? "border-2 border-primary" : "border-border",
              )}
            >
              <h2 className="font-semibold text-card-foreground">{name}</h2>
              <p className="mt-3 font-[family-name:var(--font-heading)] text-3xl font-bold text-amount">{price}</p>
              <p className="mt-1 text-sm text-muted-foreground">{period}</p>
              <ul className="mt-6 mb-8 space-y-3">
                {features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm text-card-foreground">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    {feature}
                  </li>
                ))}
              </ul>
              {id === "free" ? (
                <Button variant="outline" className="mt-auto" asChild>
                  <Link href={backUrl}>Continuer gratuitement</Link>
                </Button>
              ) : (
                <Button variant={id === mainId ? "default" : "outline"} className="mt-auto" disabled>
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
