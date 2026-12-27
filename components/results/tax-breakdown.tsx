import type { ReactNode } from "react"
import type { AdvantageSummary } from "@/lib/fiscal/belgium/report-types"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { formatCents } from "@/lib/formatMoney"
import { getSavings } from "@/lib/optimisations"
import { cn } from "@/lib/utils"

const GOOD = "text-accent"
/** An amount to pay is no mistake, so it is not red */
const TO_PAY = "text-foreground"

const signed = (amount: number) => `${amount < 0 ? "−" : "+"} ${formatCents(amount)}`
const dueOf = (result: TaxResult) => result.estimatedTax + (result.socialContribution ?? 0)
const balanceLabel = (balance: number) => (balance < 0 ? "Montant estimé à payer" : "Remboursement estimé")

/** The outcome in its colour, next to the title of the calculation */
export function BalanceAmount({ balance }: { balance: number }) {
  return (
    <span className={cn("shrink-0 font-bold whitespace-nowrap", balance < 0 ? TO_PAY : GOOD)}>
      {balance < 0 ? (
        <span className="text-sm font-medium">À payer </span>
      ) : (
        <span className="sr-only">Remboursement estimé : </span>
      )}
      {formatCents(balance)}
    </span>
  )
}

interface TaxWaterfallProps {
  result: TaxResult
  summary: AdvantageSummary
}

/**
 * The calculation as a picture, read from top to bottom: the advantages make the tax lower, and what was
 * already paid is then compared with that tax. All bars have the same scale. Zeros are left out.
 */
export function TaxWaterfall({ result, summary }: TaxWaterfallProps) {
  const due = dueOf(result)
  const paid = result.taxesAlreadyPaid
  const balance = result.refundOrBalance
  const advantages = summary.fromDocuments + summary.fromAnswers
  const before = due + advantages
  const name = result.socialContribution ? "Impôt et cotisation" : "Impôt"
  const rows = [
    { label: `${name} avant avantages`, value: formatCents(before), from: 0, to: before, isShown: !!advantages },
    {
      label: "Vos avantages",
      value: signed(-advantages),
      from: due,
      to: before,
      bar: "bg-accent",
      text: advantages > 0 ? GOOD : undefined,
      isShown: !!advantages,
    },
    {
      label: `${name} à votre charge`,
      value: `${due < 0 ? "− " : ""}${formatCents(due)}`,
      from: 0,
      to: due,
      isTotal: true,
      isShown: !!advantages || paid > 0,
    },
    { label: "Déjà payé ou retenu", value: formatCents(paid), from: 0, to: paid, isShown: paid > 0 },
    {
      label: balanceLabel(balance),
      value: formatCents(balance),
      from: due,
      to: paid,
      bar: balance < 0 ? "bg-amber-400" : "bg-accent",
      text: balance < 0 ? TO_PAY : GOOD,
      isTotal: true,
      isShown: true,
    },
  ].filter((row) => row.isShown)
  const scale = Math.max(before, due, paid, 1)
  const position = (amount: number) => (Math.min(Math.max(amount, 0), scale) / scale) * 100

  return (
    <dl>
      {rows.map(({ label, value, from, to, bar = "bg-muted-foreground/35", text, isTotal }) => {
        const [start, end] = [position(Math.min(from, to)), position(Math.max(from, to))]
        return (
          <div
            key={label}
            className={cn(
              "grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-2 py-3 sm:grid-cols-[17rem_1fr_7.5rem]",
              isTotal && "border-t border-border last:pb-0",
            )}
          >
            <dt className={cn("text-sm", isTotal ? "font-semibold text-card-foreground" : "text-muted-foreground")}>
              {label}
            </dt>
            <dd
              className={cn(
                "text-right font-[family-name:var(--font-heading)] font-bold whitespace-nowrap tabular-nums text-card-foreground sm:order-last",
                isTotal && "text-lg",
                text,
              )}
            >
              {value}
            </dd>
            <div aria-hidden="true" className="col-span-2 h-3 sm:col-span-1">
              <div
                className={cn("h-full min-w-1 rounded-sm", bar)}
                style={{ marginLeft: `${start}%`, width: `${end - start}%` }}
              />
            </div>
          </div>
        )
      })}
    </dl>
  )
}

interface LineProps {
  label: string
  value: string
  kind?: "part" | "total"
  color?: string
  children?: ReactNode
}

const Line = ({ label, value, kind, color, children }: LineProps) => (
  <div className={cn("py-2.5", kind === "part" ? "pl-4" : "border-t border-border")}>
    <div className={cn("flex items-baseline justify-between gap-4 text-sm", kind === "total" && "font-semibold")}>
      <span className="text-card-foreground">{label}</span>
      <span className={cn("shrink-0 font-semibold whitespace-nowrap tabular-nums text-card-foreground", color)}>
        {value}
      </span>
    </div>
    {children}
  </div>
)

const Note = ({ children }: { children: ReactNode }) => (
  <p className="mt-1 text-xs text-muted-foreground">{children}</p>
)

/** Every step from the first tax to the refund */
export function TaxSteps({ result }: { result: TaxResult }) {
  const { socialContribution = 0, municipalTax, advanceSurcharge = 0, refundOrBalance: balance } = result
  return (
    <div>
      <Line label="Impôt avant avantages" value={formatCents(result.baseTax)} />
      {getSavings(result).map((item) => (
        <Line
          key={item.id}
          kind="part"
          label={item.title}
          value={signed(-item.amount)}
          color={item.amount > 0 ? GOOD : TO_PAY}
        />
      ))}
      <Line
        kind="total"
        label="= Impôt après avantages"
        value={`${result.estimatedTax < 0 ? "− " : ""}${formatCents(result.estimatedTax)}`}
      >
        {municipalTax !== undefined && <Note>Dont {formatCents(municipalTax)} de taxe communale.</Note>}
        {advanceSurcharge > 0 && (
          <Note>
            Dont {formatCents(advanceSurcharge)} de majoration, parce que les versements anticipés manquent ou sont trop
            bas.
          </Note>
        )}
      </Line>
      {socialContribution > 0 && (
        <Line label="+ Cotisation spéciale de sécurité sociale" value={formatCents(socialContribution)} />
      )}
      <Line label="− Déjà payé ou retenu" value={formatCents(result.taxesAlreadyPaid)} />
      <Line
        kind="total"
        label={`= ${balanceLabel(balance)}`}
        value={formatCents(balance)}
        color={balance < 0 ? TO_PAY : GOOD}
      />
      <p className="border-t border-border pt-3 text-xs text-muted-foreground">
        Taux effectif : {(result.effectiveTaxRate * 100).toLocaleString("fr-BE", { maximumFractionDigits: 1 })} % de vos
        revenus imposables ({formatCents(result.taxableIncome)}).
      </p>
    </div>
  )
}
