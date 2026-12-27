"use client"

import { useState } from "react"
import { PiggyBank } from "lucide-react"
import { PartnerButton } from "@/components/results/partner-button"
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
  return <PensionCard example={example} index={index} onChange={setIndex} source="first_result" />
}

interface PensionCardProps {
  example: Example
  /** The amount that is chosen, among the options of the example */
  index: number
  onChange: (index: number) => void
  /** The page it is on, for the button of the partner */
  source: string
  /** The request is the main button of the page */
  isMain?: boolean
}

/** What pension savings would change for this household. The amounts come from the tax engine. */
export function PensionCard({ example, index, onChange, source, isMain }: PensionCardProps) {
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
          <p className="text-sm text-muted-foreground">Un avantage calculé pour vous, déclaration {filingYear}</p>
        </div>
      </div>

      {options.length > 1 && (
        <fieldset className="mt-6">
          <legend className="text-sm font-semibold text-card-foreground">
            Combien mettre de côté en {payBefore}
            {isTopUp && ", au total"}
            {people > 1 && ", par personne"} ?
          </legend>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {options.map(({ perPerson }, i) => (
              <label
                key={perPerson}
                className={cn(
                  "cursor-pointer rounded-lg border px-3 py-2.5 text-center text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary",
                  i === index
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-foreground hover:border-primary/40",
                )}
              >
                <input
                  type="radio"
                  name="pension-amount"
                  className="sr-only"
                  checked={i === index}
                  onChange={() => onChange(i)}
                />
                {formatMoney(perPerson)}
              </label>
            ))}
          </div>
        </fieldset>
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
        <PartnerButton source={source} isMain={isMain} />
        <p className="text-xs text-muted-foreground">Assurances Maron, partenaire de Magifin</p>
      </div>
    </section>
  )
}
