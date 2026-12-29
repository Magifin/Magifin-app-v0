"use client"

import { useEffect, useId, useState } from "react"
import { Input } from "@/components/ui/input"
import { InfoTip } from "@/components/wizard/info-tip"
import { formatAmount, parseAmount } from "@/lib/amount"
import type { PensionExample } from "@/lib/fiscal/belgium/report-types"
import { formatMoney } from "@/lib/formatMoney"
import { PENSION_HIGH, PENSION_MAX_BEFORE, PENSION_RATE, PENSION_STEP, pensionRange } from "@/lib/pension-rule"
import { cn } from "@/lib/utils"

interface PensionAmountProps {
  example: PensionExample
  /** For each person, over the whole year */
  value: number
  onChange: (amount: number) => void
  className?: string
}

/** Everyone chooses the amount: with the slider, or by typing it */
export function PensionAmount({ example, value, onChange, className }: PensionAmountProps) {
  const { payBefore, isTopUp, people } = example
  const { min, max } = pensionRange(example)
  const id = useId()
  const [text, setText] = useState(() => formatAmount(value))
  // The slider moves the text, but not while a number is half typed
  useEffect(() => setText(formatAmount(value)), [value])

  const typed = parseAmount(text)
  const isOutside = typed !== undefined && (typed < min || typed > max)
  const keep = (amount: number) => onChange(Math.round(Math.min(Math.max(amount, min), max)))

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <label htmlFor={id} className="text-sm font-semibold text-card-foreground">
          Combien mettre de côté en {payBefore}
          {isTopUp && ", au total"}
          {people > 1 && ", par personne"}&nbsp;?
        </label>
        <div className="flex items-center gap-2">
          <Input
            id={id}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={text}
            aria-describedby={`${id}-range`}
            onChange={(event) => {
              setText(event.target.value)
              const amount = parseAmount(event.target.value)
              if (amount !== undefined && Number.isInteger(amount) && amount >= min && amount <= max) onChange(amount)
            }}
            onBlur={() => {
              keep(typed ?? value)
              setText(formatAmount(Math.round(Math.min(Math.max(typed ?? value, min), max))))
            }}
            className="h-11 w-24 text-right text-base font-semibold"
          />
          <span className="text-sm text-muted-foreground">€</span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={PENSION_STEP}
        value={value}
        onChange={(event) => keep(Number(event.target.value))}
        aria-label="Montant à mettre de côté"
        aria-valuetext={formatMoney(value)}
        className="mt-2 block h-6 w-full cursor-pointer accent-primary"
      />
      <div id={`${id}-range`} className="flex items-center justify-between text-sm text-muted-foreground">
        <span className={cn(isOutside && typed < min && "font-semibold text-amber-800")}>Dès {formatMoney(min)}</span>
        <span className="flex items-center">
          <span className={cn(isOutside && typed > max && "font-semibold text-amber-800")}>
            Maximum {formatMoney(max)}
            {people > 1 && " chacun"} en {payBefore}
          </span>
          <InfoTip
            term="Maximum par an"
            text={`Vous choisissez librement le montant. Jusqu'à ${formatMoney(max)} par personne et par an, l'État rend ${PENSION_RATE * 100}\u00A0%.`}
            points={[
              `Ce maximum peut changer chaque année. En ${PENSION_MAX_BEFORE.year}, il était de ${formatMoney(PENSION_MAX_BEFORE.max)}.`,
              `La loi permet aussi de verser jusqu'à ${formatMoney(PENSION_HIGH.max)}, mais à ${PENSION_HIGH.rate * 100}\u00A0% sur tout. C'est plus intéressant seulement au-dessus de ${formatMoney((max * PENSION_RATE) / PENSION_HIGH.rate)}.`,
              "Chaque assureur fixe son propre minimum. Maron vous le confirme.",
            ]}
          />
        </span>
      </div>
    </div>
  )
}
