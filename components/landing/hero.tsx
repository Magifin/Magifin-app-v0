import Link from "next/link"
import { ArrowRight, Check, FileUp } from "lucide-react"
import { ExampleResult } from "@/components/landing/example-result"
import { Button } from "@/components/ui/button"
import { COVERED_PEOPLE, COVERED_PLACES } from "@/lib/coverage"

const PROMISES = ["Résultat gratuit", "Sans créer de compte", "Sans carte bancaire"]

export function Hero() {
  return (
    <section className="px-6 pt-10 pb-20 sm:pt-16 lg:pb-28">
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <div>
          <h1 className="font-[family-name:var(--font-heading)] text-4xl font-bold leading-tight tracking-tight text-foreground text-balance sm:text-5xl lg:text-6xl">
            Découvrez combien d&apos;impôts vous pourriez récupérer.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground text-pretty">
            Ajoutez votre déclaration préremplie ou répondez à quelques questions. Magifin calcule votre impôt et vous dit
            combien d&apos;avantages il vous reste à vérifier.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" className="h-12 rounded-full px-7 text-base" asChild>
              <Link href="/wizard?new=true">
                Estimer mon impôt
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" size="lg" className="h-12 rounded-full px-7 text-base" asChild>
              <Link href="/import">
                <FileUp className="mr-1 h-4 w-4" />
                Vérifier mon PDF MyMinfin
              </Link>
            </Button>
          </div>

          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
            {PROMISES.map((promise) => (
              <li key={promise} className="flex items-center gap-1.5 text-sm text-foreground">
                <Check className="h-4 w-4 text-accent" aria-hidden />
                {promise}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">
            Pour les {COVERED_PEOPLE} qui habitent {COVERED_PLACES}. Les autres suivront.
          </p>
        </div>

        <ExampleResult />
      </div>
    </section>
  )
}
