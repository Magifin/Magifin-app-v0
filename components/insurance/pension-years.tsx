"use client"

import { useState } from "react"
import { formatMoney } from "@/lib/formatMoney"
import { cn } from "@/lib/utils"

/** A contract runs for at least ten years */
const MIN_YEARS = 10
const MAX_YEARS = 40

interface PensionYearsProps {
  /** For the whole household, each year */
  paid: number
  gain: number
  /** On top of what the household already saves */
  isTopUp: boolean
}

/** What the same amount brings when it is paid every year, with the rules of today */
export function PensionYears({ paid, gain, isTopUp }: PensionYearsProps) {
  const [years, setYears] = useState(25)
  return (
    <section className="flex flex-col rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">
        Et si vous continuez chaque année&nbsp;?
      </h2>
      <p className="text-sm text-muted-foreground">Le même montant, avec les règles d&apos;aujourd&apos;hui</p>

      <p aria-live="polite" className="mt-6">
        <span className="block font-[family-name:var(--font-heading)] text-4xl font-bold tracking-tight whitespace-nowrap text-amount">
          {formatMoney(gain * years)}
        </span>
        <span className="text-card-foreground">d&apos;impôt en moins en {years} ans</span>
      </p>

      <div aria-hidden="true" className="mt-5 flex min-h-28 flex-1 items-end gap-0.5">
        {Array.from({ length: MAX_YEARS }, (_, i) => i + 1).map((year) => (
          <span
            key={year}
            title={`${year} ans : ${formatMoney(gain * year)}`}
            className={cn("flex-1 rounded-t-sm transition-colors", year <= years ? "bg-primary" : "bg-muted")}
            style={{ height: `${(year / MAX_YEARS) * 100}%` }}
          />
        ))}
      </div>
      <label className="mt-4 text-sm font-semibold text-card-foreground">
        Pendant {years} ans
        <input
          type="range"
          min={MIN_YEARS}
          max={MAX_YEARS}
          value={years}
          onChange={(event) => setYears(Number(event.target.value))}
          aria-valuetext={`${years} ans`}
          className="mt-2 block h-6 w-full cursor-pointer accent-primary"
        />
      </label>

      <p className="pt-5 text-sm leading-relaxed text-muted-foreground">
        Vous aurez versé {formatMoney(paid * years)}
        {isTopUp && " de plus"}. Ce que vous recevrez à la pension dépend du rendement et des frais
        du contrat.
      </p>
    </section>
  )
}
