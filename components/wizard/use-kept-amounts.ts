"use client"

import { useState } from "react"
import { hasSalaryStep, useWizard } from "@/lib/wizard-store"
import { getMainTopic, type WizardAnswers } from "@/lib/wizard/answers"
import { amountsOf, hasTotalWithheld, withAmounts, withheldOf, type Both } from "@/lib/wizard/kept-amounts"
import type { PersonFieldId } from "@/lib/wizard/person-fields"

export type KeptAmounts = ReturnType<typeof useKeptAmounts>
type Withheld = ReturnType<typeof withheldOf>

/**
 * Closing a choice takes its amounts out of the calculation, but a second click brings them back:
 * a wrong click must not cost anyone their work. Only as long as the page is open.
 */
export function useKeptAmounts() {
  const { state, setAnswer } = useWizard()
  const { answers } = state
  const [kept, setKept] = useState<Both>({ you: {}, partner: {} })
  /** The tax withheld on the salary alone. Unknown when a benefit was already filled in before this page opened. */
  const [salaryOnly] = useState<Withheld | null>(() => (hasTotalWithheld(answers) ? null : withheldOf(answers)))
  /** The total of every certificate, as long as the benefits are closed */
  const [total, setTotal] = useState<Withheld | null>(null)

  const save = ({ you, partner }: Both, withheld: Withheld | null) => {
    setAnswer("you", you)
    setAnswer("partner", withheld ? { ...partner, taxWithheld: withheld.partner } : partner)
    if (withheld) setAnswer("taxesAlreadyPaid", withheld.you ?? 0)
  }

  return {
    /** The benefits are gone, but nobody knows how much of the total was withheld on the salary */
    mustCheckWithheld: total !== null && salaryOnly === null && !hasTotalWithheld(answers),
    close: (ids: PersonFieldId[]) => {
      const closing = amountsOf(answers, ids)
      // What was taken away inside a card before does not come back with that card
      const before = without(kept, ids)
      setKept({ you: { ...before.you, ...closing.you }, partner: { ...before.partner, ...closing.partner } })
      const next = without(answers, ids)
      const isTotalGone =
        hasTotalWithheld(answers) && !hasTotalWithheld(next) && !getMainTopic(answers) && hasSalaryStep(answers)
      if (isTotalGone) setTotal(withheldOf(answers))
      save(next, isTotalGone ? salaryOnly : null)
    },
    reopen: (ids: PersonFieldId[]) => {
      const next = withAmounts(answers, kept, ids)
      const isTotalBack = total !== null && !hasTotalWithheld(answers) && hasTotalWithheld(next)
      if (isTotalBack) setTotal(null)
      save(next, isTotalBack ? total : null)
      setKept(without(kept, ids))
    },
  }
}

function without(both: WizardAnswers | Both, ids: PersonFieldId[]): Both {
  const others = Object.keys({ ...both.you, ...both.partner }) as PersonFieldId[]
  return amountsOf(both, others.filter((id) => !ids.includes(id)))
}
