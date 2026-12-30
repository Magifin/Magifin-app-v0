"use client"

import { useRef } from "react"
import { useWizard } from "@/lib/wizard-store"
import { amountsOf, withAmounts } from "@/lib/wizard/kept-amounts"
import { peopleOf } from "@/lib/wizard/people"
import type { PersonFieldId } from "@/lib/wizard/person-fields"

/**
 * Closing a choice takes its amounts out of the calculation, but a second click brings them back:
 * a wrong click must not cost anyone their work. Only as long as the page is open.
 */
export function useKeptAmounts() {
  const { state, setAnswer } = useWizard()
  const { answers } = state
  const kept = useRef<Parameters<typeof withAmounts>[1]>({ you: {}, partner: {} })
  return {
    close: (ids: PersonFieldId[]) => {
      const [closing, before] = [amountsOf(answers, ids), kept.current]
      kept.current = {
        you: { ...before.you, ...closing.you },
        partner: { ...before.partner, ...closing.partner },
      }
      peopleOf(answers, setAnswer).onClear(ids)
    },
    reopen: (ids: PersonFieldId[]) => {
      const { you, partner } = withAmounts(answers, kept.current, ids)
      setAnswer("you", you)
      setAnswer("partner", partner)
      const others = Object.keys({ ...kept.current.you, ...kept.current.partner }) as PersonFieldId[]
      kept.current = amountsOf(kept.current, others.filter((id) => !ids.includes(id)))
    },
  }
}
