import Link from "next/link"
import { ArrowRight, Baby, Gift, ToyBrick } from "lucide-react"
import { IconCircle } from "@/components/ui/icon-circle"
import { Button } from "@/components/ui/button"

const SOURCE_URL =
  "https://www.rtbf.be/article/declaration-fiscale-2026-tout-ce-qu-il-faut-savoir-11718964"

const TO_CHECK = [
  { icon: ToyBrick, label: "Vos frais de garde" },
  { icon: Gift, label: "Vos dons" },
  { icon: Baby, label: "Vos enfants à charge" },
]

export const CheckDeclaration = () => (
  <section id="declaration" className="scroll-mt-20 border-t border-border/50 bg-card px-6 py-20">
    <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
      <div>
        <p className="font-[family-name:var(--font-heading)] text-7xl font-bold tracking-tight text-amount sm:text-8xl">
          93&nbsp;%
        </p>
        <p className="mt-4 max-w-md text-lg text-card-foreground text-pretty">
          des personnes qui ont reçu une proposition de déclaration simplifiée l&apos;an dernier étaient d&apos;accord avec
          elle. Pour les autres, il y avait des erreurs à corriger ou des oublis à réparer.
        </p>
        <p className="mt-3 text-sm text-muted-foreground">
          Source :{" "}
          <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
            RTBF, déclaration fiscale 2026
          </a>
        </p>
      </div>

      <div>
        <h2 className="font-[family-name:var(--font-heading)] text-3xl font-bold tracking-tight text-card-foreground text-balance sm:text-4xl">
          Votre déclaration simplifiée est-elle complète&nbsp;?
        </h2>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground text-pretty">
          Trois points à regarder avant de l&apos;accepter&nbsp;:
        </p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-3">
          {TO_CHECK.map(({ icon, label }) => (
            <li key={label} className="flex items-center gap-3 sm:flex-col sm:items-start">
              <IconCircle icon={icon} tone="done" />
              <span className="font-medium text-card-foreground">{label}</span>
            </li>
          ))}
        </ul>
        <p className="mt-6 leading-relaxed text-muted-foreground text-pretty">
          Ajoutez le PDF de votre déclaration MyMinfin. Magifin lit les montants, vous les vérifiez, puis vous complétez ce
          qui manque.
        </p>
        <Button size="lg" className="mt-6 h-12 rounded-full px-7 text-base" asChild>
          <Link href="/import">
            Vérifier ma déclaration
            <ArrowRight className="ml-1 h-4 w-4" />
          </Link>
        </Button>
      </div>
    </div>
  </section>
)
