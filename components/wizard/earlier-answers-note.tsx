import { History } from "lucide-react"

interface EarlierAnswersNoteProps {
  /** The year these answers were given for */
  incomeYear: number
  taxYear: number
  /** The page with the year, before the ones to check */
  isStart: boolean
}

/** Says that the answers on this page come from another year, until the person goes on */
export function EarlierAnswersNote({ incomeYear, taxYear, isStart }: EarlierAnswersNoteProps) {
  return (
    <p className="mb-6 flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-sm text-foreground">
      <History className="h-5 w-5 shrink-0 text-primary" aria-hidden />
      {isStart
        ? `Vos réponses de ${incomeYear} sont gardées. Les pages suivantes vous les montrent une par une.`
        : `Repris de ${incomeYear}. Corrigez ce qui a changé en ${taxYear - 1}, puis continuez.`}
    </p>
  )
}
