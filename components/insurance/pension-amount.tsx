"use client"

import { useEffect, useId, useState } from "react"
import { Input } from "@/components/ui/input"
import { InfoTip } from "@/components/wizard/info-tip"
import { formatAmount, parseAmount } from "@/lib/amount"
import type { PensionExample } from "@/lib/fiscal/belgium/report-types"
import { formatMoney } from "@/lib/formatMoney"
import { aboveFirstMax, PENSION_MAX_BEFORE, PENSION_OFFICIAL_UNTIL, PENSION_STEP, pensionRange, usefulPensionMax } from "@/lib/pension-rule"
import { cn } from "@/lib/utils"

interface PensionAmountProps {
  example: PensionExample
  /** For each person, over the whole year */
  value: number
  onChange: (amount: number) => void
  className?: string
}

const percent = (rate: number) => `${Math.round(rate * 100)}\u00A0%`

/** Everyone chooses the amount: with the slider, or by typing it */
export function PensionAmount({ example, value, onChange, className }: PensionAmountProps) {
  const { payBefore, isTopUp, people } = example
  const { low, lowRate, high, highRate } = example.limits
  const { min, max } = pensionRange(example)
  // Someone with little tax reaches the limit before: the card says that already
  const above = usefulPensionMax(example) < low ? null : aboveFirstMax(example, value)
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
      <div className="relative h-5 text-sm text-muted-foreground">
        <span className={cn(isOutside && typed < min && "font-semibold text-amber-800")}>Dès {formatMoney(min)}</span>
        {low > min && low < max && (
          <button
            type="button"
            onClick={() => keep(low)}
            // The thumb of the slider is 16 pixels wide and stays inside the track
            style={{ left: `calc(8px + (100% - 16px) * ${(low - min) / (max - min)})` }}
            className="absolute top-0 -translate-x-1/2 cursor-pointer whitespace-nowrap underline-offset-4 before:absolute before:-top-1.5 before:left-1/2 before:h-1.5 before:w-px before:bg-muted-foreground hover:underline"
          >
            {formatMoney(low)}
          </button>
        )}
        <span className={cn("absolute top-0 right-0", isOutside && typed > max && "font-semibold text-amber-800")}>
          {formatMoney(max)}
        </span>
      </div>
      <div id={`${id}-range`} className="mt-2 flex items-center text-sm text-muted-foreground">
        <span>
          En {payBefore}
          {people > 1 && ", par personne"}&nbsp;: {percent(lowRate)} rendus jusqu&apos;à {formatMoney(low)}, ou{" "}
          {percent(highRate)} jusqu&apos;à {formatMoney(high)}.
        </span>
        <InfoTip
          term={`Les deux maximums de ${payBefore}`}
          text="Vous choisissez librement le montant. L'État vous rend une partie de ce que vous versez."
          points={[
            `Jusqu'à ${formatMoney(low)}, il rend ${percent(lowRate)}.`,
            `Au-dessus, il rend ${percent(highRate)} sur tout le montant, jusqu'à ${formatMoney(high)}. Vous gagnez donc plus seulement à partir de ${formatMoney((low * lowRate) / highRate)}.`,
            `Pour dépasser ${formatMoney(low)}, vous devez le demander clairement à la banque ou à l'assureur, chaque année.`,
            `Ces maximums peuvent changer chaque année. En ${PENSION_MAX_BEFORE.year}, le premier était de ${formatMoney(PENSION_MAX_BEFORE.max)}.`,
            "Chaque assureur fixe son propre minimum. Maron vous le confirme.",
          ]}
        />
      </div>
      {payBefore > PENSION_OFFICIAL_UNTIL && (
        <p className="mt-2 text-sm text-muted-foreground">
          Règles {payBefore} encore provisoires&nbsp;: Magifin utilise les maximums de {PENSION_OFFICIAL_UNTIL}.
        </p>
      )}
      {above && (
        <p role="status" className="mt-2 text-sm font-medium text-card-foreground">
          {above.extraGain >= 1
            ? `Comparé à ${formatMoney(low)}, vous versez ${formatMoney(above.extraPaid)} de plus, et votre impôt baisse de ${formatMoney(above.shownGain)} de plus.`
            : `Avec ${formatMoney(low)}, vous versez moins et votre impôt baisse au moins autant.`}
          {above.extraGain < 1 && (
            <button
              type="button"
              onClick={() => keep(low)}
              className="ml-2 cursor-pointer font-semibold text-primary underline underline-offset-4"
            >
              Choisir {formatMoney(low)}
            </button>
          )}
        </p>
      )}
    </div>
  )
}
