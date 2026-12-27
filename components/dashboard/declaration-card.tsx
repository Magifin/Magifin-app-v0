import Link from "next/link"
import { ArrowRight, Check, Edit3 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatDeclarationYear } from "@/lib/format-declaration-year"
import { formatCents } from "@/lib/formatMoney"
import { DECLARATION_STEPS, type NextStep } from "@/lib/next-step"
import { buildFolderUrl, buildResumeUrl } from "@/lib/resume-url"
import { cn } from "@/lib/utils"

interface DeclarationStepsProps {
  position: number
  statuses: string[]
  /** Ticks the last step. Without it, there is no box to tick. */
  onSent?: (isSent: boolean) => void
}

/** The way from the first question to MyMinfin, with the step this declaration is at */
export function DeclarationSteps({ position, statuses, onSent }: DeclarationStepsProps) {
  return (
    <ol className="mt-7 grid sm:grid-cols-4 sm:gap-3">
      {DECLARATION_STEPS.map((label, i) => {
        const isDone = i < position
        const isNow = i === position
        return (
          <li
            key={label}
            aria-current={isNow ? "step" : undefined}
            className={cn(
              "border-l-4 pb-3 pl-4 sm:border-t-4 sm:border-l-0 sm:pt-3 sm:pb-0 sm:pl-0",
              isDone ? "border-primary" : isNow ? "border-accent/45" : "border-border",
            )}
          >
            <p
              className={cn(
                "flex items-center gap-1.5 text-sm text-card-foreground",
                isNow ? "font-bold" : "font-medium",
              )}
            >
              {isDone && <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />}
              {label}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">{statuses[i]}</p>
            {onSent && i === DECLARATION_STEPS.length - 1 && (
              <label className="mt-1 flex min-h-9 cursor-pointer items-center gap-2 text-sm font-semibold text-primary">
                <input
                  type="checkbox"
                  checked={isDone}
                  onChange={(event) => onSent(event.target.checked)}
                  className="h-5 w-5 shrink-0 accent-primary"
                />
                C&apos;est envoyé
              </label>
            )}
          </li>
        )
      })}
    </ol>
  )
}

interface DeclarationCardProps {
  id: string
  name: string
  taxYear: number
  /** Undefined while it is being calculated, or when an answer is missing */
  balance: number | undefined
  next: NextStep | null
  error: string | null
  onSent: (isSent: boolean) => void
}

/** The declaration someone is working on: the amount, the next step, and the two other ways in */
export function DeclarationCard({ id, name, taxYear, balance, next, error, onSent }: DeclarationCardProps) {
  const resultsUrl = buildFolderUrl(id)
  const editUrl = buildResumeUrl(undefined, id)
  const isExternal = next?.href.startsWith("https://")
  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h2 className="text-sm text-muted-foreground">
            <span className="block font-medium break-words text-card-foreground">{name}</span>
            {formatDeclarationYear(taxYear - 1)}
          </h2>
          <p className="mt-2 font-[family-name:var(--font-heading)] text-4xl font-bold whitespace-nowrap text-amount sm:text-5xl">
            {balance === undefined ? "---" : formatCents(balance)}
          </p>
          {balance !== undefined && (
            <p className="mt-1 text-sm text-card-foreground">
              {balance < 0 ? "à payer" : "à récupérer"}, selon vos réponses
            </p>
          )}
        </div>
        <div className="lg:w-96">
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : (
            next && (
              <>
                <p className="mb-3 font-semibold text-card-foreground">{next.text}</p>
                <Button size="lg" className="w-full" asChild>
                  {isExternal ? (
                    <a href={next.href} target="_blank" rel="noopener noreferrer">
                      {next.label}
                      <ArrowRight className="h-4 w-4" />
                    </a>
                  ) : (
                    <Link href={next.href}>
                      {next.label}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  )}
                </Button>
              </>
            )
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            {next?.href !== editUrl && (
              <Button variant="outline" className="flex-1" asChild>
                <Link href={editUrl}>
                  <Edit3 className="h-4 w-4" />
                  Modifier mes réponses
                </Link>
              </Button>
            )}
            {next?.href !== resultsUrl && (
              <Button variant="outline" className="flex-1" asChild>
                <Link href={resultsUrl}>Voir mes résultats</Link>
              </Button>
            )}
          </div>
        </div>
      </div>
      {next && (
        <DeclarationSteps
          position={next.position}
          statuses={next.statuses}
          onSent={next.canBeSent ? onSent : undefined}
        />
      )}
    </section>
  )
}
