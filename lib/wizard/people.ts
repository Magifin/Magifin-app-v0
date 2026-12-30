import { isCouple, type WizardAnswers } from "@/lib/wizard/answers"
import type { PersonDetails, PersonFieldId } from "@/lib/wizard/person-fields"

/** Amounts of the first person that have their own key in the answers */
const OWN_KEYS = {
  salary: "annualGrossIncome",
  taxWithheld: "taxesAlreadyPaid",
  pensionSavings: "pensionSavingAmount",
  serviceVouchers: "serviceVouchersAmount",
} as const

type OwnField = keyof typeof OWN_KEYS

/** All amounts of the first person */
export function firstPerson(answers: WizardAnswers): PersonDetails {
  const own = Object.fromEntries(
    Object.entries(OWN_KEYS).map(([field, key]) => [field, answers[key] || undefined]),
  )
  return { ...answers.you, ...own }
}

type SetAnswer = <K extends keyof WizardAnswers>(key: K, value: WizardAnswers[K]) => void

/** Reads and changes the amounts of each person of the declaration */
export function peopleOf(answers: WizardAnswers, setAnswer: SetAnswer) {
  return {
    you: firstPerson(answers),
    partner: isCouple(answers) ? answers.partner : null,
    onYouChange: (id: PersonFieldId, value: number | undefined) => {
      if (id in OWN_KEYS) setAnswer(OWN_KEYS[id as OwnField], value ?? 0)
      else setAnswer("you", { ...answers.you, [id]: value })
    },
    /** Several amounts of both people at once: one change would undo the other */
    onClear: (ids: PersonFieldId[]) => {
      const without = (details: PersonDetails) =>
        Object.fromEntries(Object.entries(details).filter(([id]) => !ids.includes(id as PersonFieldId)))
      setAnswer("you", without(answers.you))
      setAnswer("partner", without(answers.partner))
    },
    onPartnerChange: (id: PersonFieldId, value: number | undefined) =>
      setAnswer("partner", { ...answers.partner, [id]: value }),
  }
}

/** A benefit or a pension of the same year: the tax withheld is then of all these incomes together */
export const hasBenefits = ({ unemployment, sickness, otherReplacement, pension }: PersonDetails) =>
  [unemployment, sickness, otherReplacement, pension].some((amount) => (amount ?? 0) > 0)

/** More tax withheld than salary is most often a missing zero, so the person is asked to check */
export function isWithheldAboveSalary(details: PersonDetails) {
  const { salary = 0, taxWithheld = 0 } = details
  return !hasBenefits(details) && salary > 0 && taxWithheld > salary
}
