"use client"

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { formatMoney } from "@/lib/formatMoney"
import type { SavingsYear } from "@/lib/savings"

interface SavingsChartProps {
  data: SavingsYear[]
  target?: number
  capitalLabel?: string
  paidLabel?: string
}

const CAPITAL = "var(--primary)"
const PAID = "var(--muted-foreground)"

const shortMoney = (value: number) =>
  value >= 1_000_000
    ? `${(value / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}\u00A0M€`
    : value >= 10_000
      ? `${(value / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}\u00A0k€`
      : formatMoney(value)

/** Round amounts from 0 to above the highest one */
function moneyTicks(most: number) {
  const rough = (most || 100) / 4
  const size = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((part) => part * size).find((value) => value >= rough) ?? 10 * size
  return Array.from({ length: Math.ceil((most || 100) / step - 1e-9) + 1 }, (_, index) => index * step)
}

/** At most six years below the chart, always with the last one */
function yearTicks(last: number) {
  const step = [1, 2, 5, 10].find((size) => last / size <= 5) ?? 10
  const ticks = Array.from({ length: Math.floor(last / step) + 1 }, (_, index) => index * step)
  if (ticks.at(-1) === last) return ticks
  return [...(last - ticks.at(-1)! < step / 2 ? ticks.slice(0, -1) : ticks), last]
}

export function SavingsChart({
  data,
  target,
  capitalLabel = "Votre épargne",
  paidLabel = "Vos versements",
}: SavingsChartProps) {
  const last = data.length - 1
  const amounts = moneyTicks(Math.max(target ?? 0, ...data.flatMap(({ capital, paid }) => [capital, paid])))
  return (
    <figure>
      <div className="h-64" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="year"
              type="number"
              domain={[0, last]}
              ticks={yearTicks(last)}
              tickFormatter={(year: number) => (year === 0 ? "Départ" : `${year}\u00A0an${year > 1 ? "s" : ""}`)}
              tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
              tickLine={false}
              axisLine={false}
              interval={0}
              tickMargin={8}
              padding={{ left: 16, right: 12 }}
            />
            <YAxis
              width={64}
              ticks={amounts}
              domain={[0, amounts.at(-1)!]}
              interval={0}
              tickFormatter={shortMoney}
              tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as SavingsChartProps["data"][number] | undefined
                if (!active || !point) return null
                return (
                  <div className="rounded-lg border border-border bg-card px-3 py-2 text-sm shadow-md">
                    <p className="font-semibold text-foreground">
                      {point.year === 0 ? "Au départ" : `Après ${point.year} an${point.year > 1 ? "s" : ""}`}
                    </p>
                    <p className="text-muted-foreground">{capitalLabel} : {formatMoney(point.capital)}</p>
                    <p className="text-muted-foreground">{paidLabel} : {formatMoney(point.paid)}</p>
                  </div>
                )
              }}
            />
            {target !== undefined && <ReferenceLine y={target} stroke="var(--foreground)" strokeWidth={1} strokeDasharray="2 4" />}
            <Line dataKey="paid" stroke={PAID} strokeWidth={2} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
            <Line dataKey="capital" stroke={CAPITAL} strokeWidth={2.5} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
        <Key line="border-t-[3px] border-primary">{capitalLabel}</Key>
        <Key line="border-t-2 border-dashed border-muted-foreground">{paidLabel}</Key>
        {target !== undefined && <Key line="border-t-2 border-dotted border-foreground">Votre objectif</Key>}
      </figcaption>
    </figure>
  )
}

const Key = ({ line, children }: { line: string; children: string }) => (
  <span className="flex items-center gap-2">
    <span aria-hidden className={`w-6 ${line}`} />
    {children}
  </span>
)
