"use client"

import Link from "next/link"
import { InsuranceSteps } from "@/components/insurance/how-it-works"
import { PensionYears } from "@/components/insurance/pension-years"
import { RequestButton } from "@/components/insurance/request-button"
import { PensionCard } from "@/components/results/pension-example"
import { Button } from "@/components/ui/button"
import type { PensionExample } from "@/lib/fiscal/belgium/report-types"
import { pensionAt } from "@/lib/pension-rule"
import { usePensionAmount } from "@/lib/use-pension-amount"

const WIKIFIN = "https://www.wikifin.be/fr/pension-et-preparation-de-la-retraite/epargne-pension"

const FACTS = [
  {
    title: "Votre argent reste à vous",
    text: "Il vous attend pour votre pension. Le retirer avant est possible, mais en général taxé à 33 %.",
  },
  {
    title: "Une seule taxe, puis plus rien",
    text: "8\u00A0% à 60 ans, ou après 10 ans si vous commencez à 55 ans ou plus. Vos versements suivants ne sont plus taxés.",
  },
  {
    title: "Un seul contrat compte par an",
    text: "Chaque personne déclare une seule épargne pension.",
  },
]

interface PensionPlanProps {
  example: PensionExample
  /** The button to ask for an offer. Null when a request was already sent. */
  action: "main" | "other" | null
  isVisitor?: boolean
  /** The general rule, for someone whose income Magifin does not know yet */
  isGeneral?: boolean
  /** The saved simulation the example comes from */
  simulationId?: string
}

/** The choice of an amount, and what it brings over the years */
export function PensionPlan({ example, action, isVisitor, isGeneral, simulationId }: PensionPlanProps) {
  const [amount, setAmount] = usePensionAmount(example, simulationId)
  const { perPerson, paid, gain } = pensionAt(example, amount)
  return (
    <div className="grid gap-6 xl:grid-cols-[6fr_5fr]">
      <PensionCard
        example={example}
        amount={amount}
        onChange={setAmount}
        isGeneral={isGeneral}
        action={action && <RequestButton product="pension" amount={perPerson} isMain={action === "main"} isVisitor={isVisitor} />}
      />
      <PensionYears paid={paid} gain={gain} isTopUp={example.isTopUp} />
    </div>
  )
}

interface InsuranceNoticeProps {
  title: string
  text: string
  href: string
  action: string
}

/** Next to the general rule, or instead of the calculation when there is nothing to gain */
export const InsuranceNotice = ({ title, text, href, action }: InsuranceNoticeProps) => (
  <section className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5 rounded-2xl border border-border bg-card p-6 shadow-sm">
    <div className="min-w-0 flex-1 basis-72">
      <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
    </div>
    <Button variant="outline" asChild>
      <Link href={href}>{action}</Link>
    </Button>
  </section>
)

/** From the general rule to the amount of this person */
export const OwnCalculation = ({ href, action = "Calculer avec mes revenus" }: { href: string; action?: string }) => (
  <InsuranceNotice
    title="Et avec vos revenus&nbsp;?"
    text="Ajoutez votre déclaration pré-remplie ou répondez à quelques questions : Magifin calcule l'impôt en moins pour vous. C'est gratuit."
    href={href}
    action={action}
  />
)

export const HowItWorks = () => (
  <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
    <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">
      Comment ça marche
    </h2>
    <InsuranceSteps />
  </section>
)

export const GoodToKnow = () => (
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
)
