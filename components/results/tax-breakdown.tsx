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

interface KeyNumbersProps {
  result: TaxResult
  summary: AdvantageSummary
}

/** The calculation in at most four numbers: the first two, minus the third, give the last one. Zeros are left out. */
export function KeyNumbers({ result, summary }: KeyNumbersProps) {
  const balance = result.refundOrBalance
  const advantages = summary.fromDocuments + summary.fromAnswers
  const numbers = [
    {
      label: result.socialContribution ? "Impôt et cotisation avant avantages" : "Impôt avant avantages",
      value: formatCents(dueOf(result) + advantages),
    },
    {
      label: "Vos avantages",
      value: signed(-advantages),
      color: advantages > 0 ? GOOD : undefined,
      isEmpty: !advantages,
    },
    { label: "Déjà payé ou retenu", value: formatCents(result.taxesAlreadyPaid), isEmpty: !result.taxesAlreadyPaid },
    {
      label: balanceLabel(balance),
      value: balance ? formatCents(balance) : formatCents(0),
      color: balance < 0 ? TO_PAY : GOOD,
      box: balance < 0 ? "border-foreground/30" : "border-accent/40 bg-accent/10",
    },
  ].filter((number) => !number.isEmpty)
  return (
    <dl className="grid grid-cols-2 gap-3 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
      {numbers.map(({ label, value, color, box }) => (
        <div key={label} className={cn("flex flex-col justify-between gap-1 rounded-xl border border-border p-4", box)}>
          <dt className="text-sm leading-snug text-muted-foreground">{label}</dt>
          <dd
            className={cn(
              "font-[family-name:var(--font-heading)] text-lg font-bold whitespace-nowrap text-card-foreground",
              color,
            )}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** What was already paid, next to the tax that is due */
export function PaidBar({ result }: { result: TaxResult }) {
  const due = Math.max(0, dueOf(result))
  const paid = result.taxesAlreadyPaid
  const balance = result.refundOrBalance
  if (paid <= 0) return null
  const isRefund = balance >= 0
  const parts = isRefund
    ? [
        { label: "Impôt dû", value: due, bar: "bg-muted-foreground/40", text: "" },
        { label: "Il vous revient", value: balance, bar: "bg-accent", text: GOOD },
      ]
    : [
        { label: "Déjà payé", value: paid, bar: "bg-muted-foreground/40", text: "" },
        { label: "Reste à payer", value: -balance, bar: "bg-amber-400", text: TO_PAY },
      ]
  return (
    <figure>
      <figcaption className="text-sm font-semibold text-card-foreground">
        {isRefund ? `Où vont les ${formatCents(paid)} déjà payés` : `Votre impôt de ${formatCents(due)}`}
      </figcaption>
      <div aria-hidden="true" className="mt-3 flex h-4 gap-1">
        {parts
          .filter((part) => part.value > 0)
          .map((part) => (
            <span
              key={part.label}
              className={cn("min-w-1 rounded-sm first:rounded-l-full last:rounded-r-full", part.bar)}
              style={{ flexGrow: part.value, flexBasis: 0 }}
            />
          ))}
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm">
        {parts.map((part) => (
          <span key={part.label} className={part.text}>
            {part.label} : <strong>{formatCents(part.value)}</strong>
          </span>
        ))}
      </div>
    </figure>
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
