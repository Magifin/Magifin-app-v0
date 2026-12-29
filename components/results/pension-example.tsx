"use client"

import { useState, type ReactNode } from "react"
import { PiggyBank } from "lucide-react"
import { Pills } from "@/components/insurance/pills"
import { RequestButton } from "@/components/insurance/request-button"
import { PartnerTag } from "@/components/results/tag"
import { IconCircle } from "@/components/ui/icon-circle"
import type { PensionExample as Example } from "@/lib/fiscal/belgium/report-types"
import { formatMoney } from "@/lib/formatMoney"
import { cn } from "@/lib/utils"

const TAX_AT_60_URL =
  "https://www.wikifin.be/fr/pension-et-preparation-de-la-retraite/epargne-pension/comment-votre-epargne-pension-est-elle-taxee"

/** On the result of a visitor, starting with the highest amount */
export function PensionExample({ example }: { example: Example }) {
  const [index, setIndex] = useState(example.options.length - 1)
  return (
    <PensionCard
      example={example}
      index={index}
      onChange={setIndex}
      action={<RequestButton product="pension" amount={example.options[index].perPerson} isVisitor />}
    />
  )
}

interface PensionCardProps {
  example: Example
  /** The amount that is chosen, among the options of the example */
  index: number
  onChange: (index: number) => void
  /** The general rule, not a calculation for this person */
  isGeneral?: boolean
  /** The button to ask for an offer */
  action?: ReactNode
}

/** What pension savings would change: for this household with the tax engine, or in general */
export function PensionCard({ example, index, onChange, isGeneral, action }: PensionCardProps) {
  const { options, payBefore, filingYear, people, isTopUp } = example
  const { paid, gain } = options[index]
  const cost = paid - gain
  const parts = [
    { label: "Impôt en moins", value: gain, bar: "bg-primary" },
    { label: "Votre effort réel", value: cost, bar: "bg-muted-foreground/30" },
  ]

  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="flex items-start gap-4">
        <IconCircle icon={PiggyBank} tone="possible" />
        <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">
              Épargne pension
            </h2>
            <PartnerTag />
          </div>
          <p className="text-sm text-muted-foreground">
            {isGeneral ? "La règle générale" : "Un avantage calculé pour vous"}, déclaration {filingYear}
          </p>
        </div>
      </div>

      {options.length > 1 && (
        <div className="mt-6">
          <Pills
            legend={
              <>
                Combien mettre de côté en {payBefore}
                {isTopUp && ", au total"}
                {people > 1 && ", par personne"}&nbsp;?
              </>
            }
            name="pension-amount"
            options={options.map(({ perPerson }, i) => ({ value: i, label: formatMoney(perPerson) }))}
            value={index}
            onChange={onChange}
          />
        </div>
      )}

      <div aria-live="polite" className="mt-6">
        <p className="font-[family-name:var(--font-heading)] text-xl font-bold text-balance text-card-foreground">
          {formatMoney(paid)} {isTopUp ? "de plus" : "épargnés"}
          {people > 1 && " à deux"}, <span className="text-accent">{formatMoney(gain)} d&apos;impôt en moins</span>
        </p>
        <div aria-hidden="true" className="mt-4 flex h-4 gap-1">
          {parts.map(({ label, value, bar }) => (
            <span
              key={label}
              className={cn("min-w-1 rounded-sm transition-all first:rounded-l-full last:rounded-r-full", bar)}
              style={{ flexGrow: value, flexBasis: 0 }}
            />
          ))}
        </div>
        <dl className="mt-2 flex justify-between gap-4 text-sm">
          {parts.map(({ label, value }) => (
            <div key={label} className="last:text-right">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-bold text-card-foreground">{formatMoney(value)}</dd>
            </div>
          ))}
        </dl>
      </div>

      <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
        {isGeneral && "Vous récupérez 30\u00A0% de ce que vous versez, si vous payez assez d'impôt. "}
        L&apos;argent reste à vous, bloqué pour votre pension. À verser avant le 31 décembre {payBefore}. En général, une{" "}
        <a
          href={TAX_AT_60_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary underline underline-offset-4"
        >
          taxe unique de 8 %
        </a>{" "}
        est retenue à 60 ans.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        {action}
        <p className="text-xs text-muted-foreground">Assurances Maron, partenaire de Magifin</p>
      </div>
    </section>
  )
}
