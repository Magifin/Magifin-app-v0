"use client"

import { createContext, useContext, type ReactNode } from "react"
import { CircleAlert } from "lucide-react"
import { amountOfIncompleteItem, type AmountId } from "@/lib/answer-edit"
import { getIncompleteItems } from "@/lib/optimisations"
import type { PersonFieldId } from "@/lib/wizard/person-fields"
import type { WizardAnswers } from "@/lib/wizard-store"

export type Person = "you" | "partner"
/** These are no amounts, but the calculation waits for them in the same way */
type MissingId = AmountId | "mortgageYear" | "childcareUnderThree" | "dividends"
const OTHER_QUESTIONS: Record<string, MissingId> = {
  mortgage_year: "mortgageYear",
  childcare_under_three: "childcareUnderThree",
  dividends: "dividends",
}
export interface MissingAmount {
  id: MissingId
  /** Whose amount it is. Undefined: of anyone in the household. */
  people?: Person[]
}

const MissingContext = createContext<MissingAmount[]>([])

/** Shows, inside one question, which amounts the calculation still waits for. They clear as soon as they are filled in. */
export function MissingAmounts({
  answers,
  isShown,
  asked = [],
  children,
}: {
  answers: WizardAnswers
  isShown: boolean
  /** Shown in any case: "Suivant" stopped at these */
  asked?: PersonFieldId[]
  children: ReactNode
}) {
  const missing = isShown
    ? getIncompleteItems(answers).flatMap(({ id, missingFor }) => {
        const amount = OTHER_QUESTIONS[id] ?? amountOfIncompleteItem(answers, id)
        return amount ? [{ id: amount, people: missingFor }] : []
      })
    : []
  return <MissingContext.Provider value={[...missing, ...asked.map((id) => ({ id }))]}>{children}</MissingContext.Provider>
}

/** Marks one more amount as missing, because something on this page cannot start without it */
export function AskedAmount({ amount, children }: { amount: MissingAmount | null; children: ReactNode }) {
  const missing = useContext(MissingContext)
  return <MissingContext.Provider value={amount ? [...missing, amount] : missing}>{children}</MissingContext.Provider>
}

export function useIsMissing() {
  const missing = useContext(MissingContext)
  return (id: MissingId, person?: Person) =>
    missing.some((amount) => amount.id === id && (!person || !amount.people || amount.people.includes(person)))
}

/** The name of an amount, in orange with an icon while it is missing */
export function AmountName({ id, children }: { id: MissingId; children: ReactNode }) {
  if (!useIsMissing()(id)) return <>{children}</>
  return (
    <span className="inline-flex items-center gap-1.5 text-amber-800">
      <CircleAlert className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />
      <span>
        {children}
        <span className="font-normal">, à compléter</span>
      </span>
    </span>
  )
}
