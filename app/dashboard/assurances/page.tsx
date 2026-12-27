"use client"

import { useState } from "react"
import Link from "next/link"
import { BackLink } from "@/components/dashboard/back-link"
import { DashboardHeader } from "@/components/dashboard/header"
import { PensionYears } from "@/components/insurance/pension-years"
import { PensionCard } from "@/components/results/pension-example"
import { Button } from "@/components/ui/button"
import type { PensionExample } from "@/lib/fiscal/belgium/report-types"
import { useCurrentSimulation } from "@/lib/use-current-simulation"
import { useTaxResult } from "@/lib/use-tax-result"

const WIKIFIN = "https://www.wikifin.be/fr/pension-et-preparation-de-la-retraite/epargne-pension"

const STEPS = [
  { title: "Vous choisissez un montant", text: "Magifin calcule l'impôt en moins avec vos réponses." },
  { title: "Vous demandez une offre", text: "Sur le site d'Assurances Maron, sans engagement." },
  { title: "Vous signez chez Maron", text: "Seulement si le contrat vous convient." },
  { title: "Votre impôt baisse", text: "Vous ajoutez l'attestation dans Magifin, l'avantage est compté." },
]

const FACTS = [
  {
    title: "Un argent pour plus tard",
    text: "Le retirer avant la pension coûte cher : en général 33 % d'impôt.",
  },
  {
    title: "8 % retenus une seule fois",
    text: "À 60 ans, ou après 10 ans si vous commencez à 55 ans ou plus.",
  },
  {
    title: "Un seul contrat compte par an",
    text: "Chaque personne déclare une seule épargne pension.",
  },
]

/** The choice of an amount, and what it brings over the years */
function PensionPlan({ example }: { example: PensionExample }) {
  const [index, setIndex] = useState(example.options.length - 1)
  const { paid, gain } = example.options[index]
  return (
    <div className="grid gap-6 xl:grid-cols-[6fr_5fr]">
      <PensionCard example={example} index={index} onChange={setIndex} source="insurance" isMain />
      <PensionYears paid={paid} gain={gain} isTopUp={example.isTopUp} />
    </div>
  )
}

const Notice = ({ title, text, href, action }: { title: string; text: string; href: string; action: string }) => (
  <section className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5 rounded-2xl border border-border bg-card p-6 shadow-sm">
    <div className="min-w-0 flex-1 basis-72">
      <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
    </div>
    <Button asChild>
      <Link href={href}>{action}</Link>
    </Button>
  </section>
)

/** "Assurances": for now pension savings, the contract that lowers the tax */
export default function InsurancePage() {
  const { simulation, loading, failed } = useCurrentSimulation()
  const tax = useTaxResult(simulation?.wizard_answers ?? null)
  const example = tax.report?.pensionExample

  let plan = null
  if (loading || tax.loading) {
    plan = (
      <div role="status" aria-label="Chargement" className="flex justify-center py-20">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  } else if (failed || tax.error) {
    plan = (
      <p role="alert" className="text-sm text-destructive">
        Le calcul n&apos;a pas pu être chargé. Rechargez la page pour réessayer.
      </p>
    )
  } else if (example) {
    plan = <PensionPlan example={example} />
  } else if (!simulation || !tax.report) {
    plan = (
      <Notice
        title="Voyez ce qu'une épargne pension vous rapporte"
        text="Magifin a besoin de vos revenus pour calculer l'impôt en moins."
        href={simulation ? "/dashboard" : "/wizard?new=true"}
        action={simulation ? "Compléter mes réponses" : "Répondre aux questions"}
      />
    )
  } else {
    plan = (
      <Notice
        title="Pas d'épargne pension à ajouter"
        text="Selon vos réponses, un versement de plus ne ferait pas baisser votre impôt."
        href="/dashboard"
        action="Voir mon espace"
      />
    )
  }

  return (
    <div className="mx-auto max-w-5xl">
      <BackLink href="/dashboard">Retour à mon espace</BackLink>
      <DashboardHeader
        title="Assurances"
        description="Préparez votre pension et payez moins d'impôt."
        hasMainButton
      />
      <div className="flex flex-col gap-6">
        {plan}
        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">
            Comment ça marche
          </h2>
          <ol className="mt-5 grid gap-x-4 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
            {STEPS.map(({ title, text }, i) => (
              <li key={title} className="border-t-4 border-primary pt-3">
                <p className="text-sm font-semibold text-card-foreground">
                  {i + 1}. {title}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">
            Bon à savoir avant de commencer
          </h2>
          <ul className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-3">
            {FACTS.map(({ title, text }) => (
              <li key={title}>
                <p className="text-sm font-semibold text-card-foreground">{title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xs text-muted-foreground">
            Source :{" "}
            <a
              href={`${WIKIFIN}/comment-votre-epargne-pension-est-elle-taxee`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary underline underline-offset-4"
            >
              Wikifin
            </a>
            . L&apos;offre et le conseil viennent d&apos;Assurances Maron, courtier inscrit à la FSMA (048305).
          </p>
        </section>
      </div>
    </div>
  )
}
