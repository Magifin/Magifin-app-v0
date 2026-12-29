import { Fragment } from "react"
import Link from "next/link"
import { Car, FileUp, House, ToyBrick } from "lucide-react"
import { IconCircle } from "@/components/ui/icon-circle"
import { Button } from "@/components/ui/button"

/** The first one has the number, the second one what the tax office does not know */
const SOURCES = [
  {
    label: "RTBF",
    url: "https://www.rtbf.be/article/la-periode-de-declaration-fiscale-ouverte-pres-de-4-millions-de-personnes-se-voient-proposer-une-declaration-simplifiee-11716428",
  },
  { label: "Testachats", url: "https://www.test-achats.be/argent/impots/news/declaration-simplifiee" },
]

const TO_CHECK = [
  { icon: ToyBrick, label: "Vos frais de garde" },
  { icon: House, label: "Votre prêt immobilier" },
  { icon: Car, label: "Vos trajets au\u00A0travail" },
]

export const CheckDeclaration = () => (
  <section id="declaration" className="scroll-mt-20 border-t border-border/50 bg-card px-6 py-20">
    <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
      <div>
        <p className="font-[family-name:var(--font-heading)] text-7xl font-bold tracking-tight text-amount sm:text-8xl">
          93&nbsp;%
        </p>
        <p className="mt-4 max-w-md text-lg text-card-foreground text-pretty">
          des personnes ont accepté la déclaration simplifiée que le fisc leur proposait l&apos;an dernier.
        </p>
        <p className="mt-3 max-w-md text-lg font-semibold text-card-foreground text-pretty">
          Mais le fisc ne connaît pas toutes vos dépenses. Ce qui manque, vous ne le récupérez pas.
        </p>
        <p className="mt-3 text-sm text-muted-foreground">
          Sources :{" "}
          {SOURCES.map(({ label, url }, i) => (
            <Fragment key={label}>
              {i > 0 && ", "}
              <a href={url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                {label}
              </a>
            </Fragment>
          ))}
        </p>
      </div>

      <div>
        <h2 className="font-[family-name:var(--font-heading)] text-3xl font-bold tracking-tight text-card-foreground text-balance sm:text-4xl">
          Votre déclaration simplifiée est&#8209;elle complète&nbsp;?
        </h2>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground text-pretty">
          Trois points à regarder avant de l&apos;accepter&nbsp;:
        </p>
        <ul className="mt-6 grid grid-cols-3 gap-3 sm:gap-4">
          {TO_CHECK.map(({ icon, label }) => (
            <li key={label} className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-background px-2 py-5 text-center">
              <IconCircle icon={icon} tone="done" />
              <span className="text-sm font-medium text-card-foreground text-balance sm:text-base">{label}</span>
            </li>
          ))}
        </ul>
        <p className="mt-6 leading-relaxed text-muted-foreground text-pretty">
          Ajoutez le PDF de votre déclaration MyMinfin. Magifin lit les montants, vous les vérifiez, puis vous complétez ce
          qui manque.
        </p>
        <Button size="lg" className="mt-6 h-12 rounded-full px-7 text-base" asChild>
          <Link href="/import">
            <FileUp className="mr-1 h-4 w-4" />
            Vérifier mon PDF MyMinfin
          </Link>
        </Button>
      </div>
    </div>
  </section>
)
