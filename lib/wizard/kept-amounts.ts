import type { WizardAnswers } from "@/lib/wizard/answers"
import type { PersonDetails, PersonFieldId } from "@/lib/wizard/person-fields"

type Both = Pick<WizardAnswers, "you" | "partner">

const pick = (details: PersonDetails, ids: PersonFieldId[]): PersonDetails =>
  Object.fromEntries(Object.entries(details).filter(([id, value]) => ids.includes(id as PersonFieldId) && value !== undefined))

/** The amounts of a choice that is closed, to bring them back when it is opened again */
export const amountsOf = ({ you, partner }: Both, ids: PersonFieldId[]): Both => ({
  you: pick(you, ids),
  partner: pick(partner, ids),
})

/** Brings closed amounts back. What was typed since then wins. */
export const withAmounts = ({ you, partner }: Both, kept: Both, ids: PersonFieldId[]): Both => ({
  you: { ...pick(kept.you, ids), ...you },
  partner: { ...pick(kept.partner, ids), ...partner },
})
