import Link from "next/link"
import { ArrowRight, Calculator, PiggyBank, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { IconCircle } from "@/components/ui/icon-circle"
import { PUBLIC_INSURANCE_URL } from "@/lib/offers"

const PRODUCTS = [
  {
    icon: Calculator,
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
    icon: ShieldCheck,
    title: "Assurances",
    text: "Voyez combien une épargne-pension fait baisser votre impôt. Notre partenaire Assurances Maron vous conseille et vous fait une offre.",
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
    icon: PiggyBank,
    title: "Finances personnelles",
    text: "Votre budget, votre épargne et vos objectifs, avec vos impôts et vos assurances.",
    action: <p className="py-2 text-center text-sm font-medium text-muted-foreground">En préparation</p>,
  },
]

export const ProductEntry = () => (
  <section id="products" className="scroll-mt-20 border-t border-border/50 bg-card px-6 py-20">
    <div className="mx-auto max-w-6xl">
      <h2 className="font-[family-name:var(--font-heading)] text-3xl font-bold tracking-tight text-card-foreground sm:text-4xl">
        Vos impôts, vos assurances et vos finances au même endroit
      </h2>
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {PRODUCTS.map(({ icon, title, text, action }) => (
          <section key={title} className="flex flex-col rounded-2xl border border-border bg-background p-6 shadow-sm">
            <IconCircle icon={icon} tone="done" />
            <h3 className="mt-5 text-lg font-semibold text-foreground">{title}</h3>
            <p className="mt-2 mb-6 leading-relaxed text-muted-foreground">{text}</p>
            <div className="mt-auto">{action}</div>
          </section>
        ))}
      </div>
    </div>
  </section>
)
