import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { FinanceDrawing, InsuranceDrawing, TaxDrawing } from "@/components/landing/drawings"
import { Button } from "@/components/ui/button"
import { PUBLIC_INSURANCE_URL } from "@/lib/offers"

const PRODUCTS = [
  {
    Drawing: TaxDrawing,
    title: "Impôts",
    text: "Estimez votre impôt, trouvez les avantages à vérifier et complétez votre déclaration.",
    action: (
      <Button variant="outline" className="w-full" asChild>
        <Link href="/wizard?new=true">
          Estimer mon impôt
          <ArrowRight className="ml-1 h-4 w-4" />
        </Link>
      </Button>
    ),
  },
  {
    Drawing: InsuranceDrawing,
    title: "Assurances",
    text: "Voyez combien une épargne pension fait baisser votre impôt. Notre partenaire Assurances Maron vous conseille et vous fait une offre.",
    action: (
      <Button variant="outline" className="w-full" asChild>
        <Link href={PUBLIC_INSURANCE_URL}>
          Voir les assurances
          <ArrowRight className="ml-1 h-4 w-4" />
        </Link>
      </Button>
    ),
  },
  {
    Drawing: FinanceDrawing,
    title: "Finances personnelles",
    text: "Voyez combien mettre de côté pour atteindre votre objectif. Le budget et le patrimoine arrivent ensuite.",
    action: (
      <Button variant="outline" className="w-full" asChild>
        {/* Not a Link: it would remember the way to the login page, and signing in would lead back there */}
        <a href="/dashboard/epargne">
          Calculer mon épargne
          <ArrowRight className="ml-1 h-4 w-4" />
        </a>
      </Button>
    ),
  },
]

export const ProductEntry = () => (
  <section id="products" className="scroll-mt-20 border-t border-border/50 bg-card px-6 py-20">
    <div className="mx-auto max-w-6xl">
      <h2 className="text-center font-[family-name:var(--font-heading)] text-3xl font-bold tracking-tight text-card-foreground text-balance sm:text-4xl">
        Vos impôts, vos assurances et vos finances au même endroit
      </h2>
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {PRODUCTS.map(({ Drawing, title, text, action }) => (
          <section key={title} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
            <Drawing />
            <div className="flex flex-1 flex-col p-6">
              <h3 className="text-lg font-semibold text-foreground">{title}</h3>
              <p className="mt-2 mb-6 leading-relaxed text-muted-foreground">{text}</p>
              <div className="mt-auto">{action}</div>
            </div>
          </section>
        ))}
      </div>
    </div>
  </section>
)
