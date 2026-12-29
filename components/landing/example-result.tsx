import { Gift, ToyBrick } from "lucide-react"
import { IconCircle } from "@/components/ui/icon-circle"
import { formatCents } from "@/lib/formatMoney"
import { EXAMPLE } from "@/lib/landing/example"

const ADDED = [
  { icon: ToyBrick, title: "Frais de garde", text: "1 500\u00A0€ payés, 190 jours", amount: EXAMPLE.childcare },
  { icon: Gift, title: "Dons", text: "200\u00A0€ donnés, avec attestation", amount: EXAMPLE.donations },
]

/** What two forgotten amounts change for an invented family */
export const ExampleResult = () => (
  <figure className="rounded-3xl border border-border bg-card p-6 shadow-lg sm:p-8">
    <figcaption className="text-sm text-muted-foreground">
      <span className="font-semibold text-card-foreground">Exemple inventé.</span> Un couple de salariés avec deux enfants,
      déclaration {EXAMPLE.taxYear}.
    </figcaption>

    <div className="mt-6 flex items-baseline justify-between gap-4 text-sm">
      <span className="text-muted-foreground">Remboursement sans ces deux montants</span>
      <span className="shrink-0 font-medium tabular-nums text-card-foreground">{formatCents(EXAMPLE.before)}</span>
    </div>

    <ul className="mt-4 divide-y divide-border border-y border-border">
      {ADDED.map(({ icon, title, text, amount }) => (
        <li key={title} className="flex items-center gap-3 py-4">
          <IconCircle icon={icon} tone="done" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-card-foreground">{title}</p>
            <p className="text-xs text-muted-foreground">{text}</p>
          </div>
          <span className="shrink-0 font-semibold tabular-nums text-amount">+ {formatCents(amount)}</span>
        </li>
      ))}
    </ul>

    <p className="mt-6 text-sm text-muted-foreground">Remboursement avec ces deux montants</p>
    <p className="mt-1 font-[family-name:var(--font-heading)] text-4xl font-bold tabular-nums text-amount sm:text-5xl">
      {formatCents(EXAMPLE.after)}
    </p>
  </figure>
)
