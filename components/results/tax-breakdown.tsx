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

interface TaxPictureProps {
  result: TaxResult
  summary: AdvantageSummary
}

/** One amount of the bar */
interface Part {
  label: string
  amount: number
  bar: string
  isResult?: boolean
  /** In green: it comes back, or makes the tax lower */
  isGain?: boolean
}

interface PictureBarProps {
  /** What the whole bar stands for */
  label?: string
  total: string
  parts: Part[]
}

function PictureBar({ label, total, parts }: PictureBarProps) {
  const shown = parts.filter(({ amount }) => amount > 0)
  return (
    <div>
      {label && (
        <p className="mb-3 flex items-baseline justify-between gap-4 text-sm text-muted-foreground">
          {label}
          <strong className="text-base tabular-nums text-card-foreground">{total}</strong>
        </p>
      )}
      {/* One part alone shows nothing that the amount does not say */}
      {shown.length > 1 && (
        <div aria-hidden="true" className="mb-3 flex h-9 gap-1">
          {shown.map((part) => (
            <div
              key={part.label}
              className={cn("min-w-2 rounded-lg", part.bar)}
              style={{ flexGrow: part.amount, flexBasis: 0 }}
            />
          ))}
        </div>
      )}
      <dl className="flex justify-between gap-6">
        {shown.map((part) => (
          <div key={part.label} className={cn(part.isResult && shown.length > 1 && "text-right")}>
            <dt className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <span aria-hidden="true" className={cn("h-2.5 w-2.5 shrink-0 rounded-full", part.bar)} />
              {part.label}
            </dt>
            <dd
              className={cn(
                "font-[family-name:var(--font-heading)] font-bold whitespace-nowrap tabular-nums",
                part.isResult ? "text-2xl" : "text-lg",
                part.isGain ? "text-amount" : "text-card-foreground",
              )}
            >
              {formatCents(part.amount)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/**
 * The calculation as a picture. First how the advantages make the tax lower, then what was already paid next to
 * that tax: the difference comes back, or is still to pay. Before anything is paid, one bar says it all: the tax
 * without advantages, with what the advantages take away. Parts that are zero are left out.
 */
export function TaxPicture({ result, summary }: TaxPictureProps) {
  const due = dueOf(result)
  const paid = result.taxesAlreadyPaid
  const balance = result.refundOrBalance
  const advantages = summary.fromDocuments + summary.fromAnswers
  const name = result.socialContribution ? "Impôt et cotisation" : "Impôt"
  const isRefund = balance >= 0
  const isUnpaid = !isRefund && paid <= 0
  const toPay: Part = { label: "Reste à payer, estimé", amount: -balance, bar: "bg-muted-foreground/35", isResult: true }
  const dueText = `${due < 0 ? "− " : ""}${formatCents(due)}`

  if (isUnpaid) {
    return (
      <div>
        <PictureBar
          label={advantages > 0 ? `${name} avant avantages` : `${name} à votre charge`}
          total={advantages > 0 ? formatCents(due + advantages) : dueText}
          parts={[{ label: "Vos avantages", amount: advantages, bar: "bg-primary", isGain: true }, toPay]}
        />
        <p className="mt-5 text-sm text-muted-foreground">
          Rien n&apos;est encore payé pour cette déclaration, selon vos réponses.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {advantages !== 0 && (
        <dl className="grid gap-x-3 gap-y-4 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-end">
          <Term label={`${name} avant avantages`} value={formatCents(due + advantages)} />
          <Sign>{advantages > 0 ? "−" : "+"}</Sign>
          <Term label="Vos avantages" value={formatCents(advantages)} color={advantages > 0 ? GOOD : undefined} />
          <Sign>=</Sign>
          <Term label={`${name} à votre charge`} value={dueText} />
        </dl>
      )}
      {isRefund ? (
        <PictureBar
          label="Vous avez déjà payé"
          total={formatCents(paid)}
          parts={[
            { label: "Votre impôt", amount: due, bar: "bg-primary" },
            { label: "Vous récupérez", amount: balance, bar: "bg-possible", isResult: true, isGain: true },
          ]}
        />
      ) : (
        <PictureBar
          label={advantages === 0 ? `${name} à votre charge` : undefined}
          total={dueText}
          parts={[{ label: "Déjà payé", amount: paid, bar: "bg-primary" }, toPay]}
        />
      )}
    </div>
  )
}

const Term = ({ label, value, color }: { label: string; value: string; color?: string }) => (
  <div className="flex items-baseline justify-between gap-4 sm:block">
    <dt className="text-sm text-muted-foreground">{label}</dt>
    <dd
      className={cn(
        "font-[family-name:var(--font-heading)] text-lg font-bold whitespace-nowrap tabular-nums text-card-foreground sm:mt-1 sm:text-xl",
        color,
      )}
    >
      {value}
    </dd>
  </div>
)

const Sign = ({ children }: { children: string }) => (
  <span aria-hidden="true" className="hidden text-xl text-muted-foreground sm:block">
    {children}
  </span>
)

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
