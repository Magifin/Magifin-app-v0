import { bothHaveSalary, isCouple, type WizardAnswers } from "@/lib/wizard/answers"
import { peopleOf } from "@/lib/wizard/people"
import type { PersonFieldId } from "@/lib/wizard/person-fields"

/** Amounts of a tax certificate, before and after the user has checked them */

export interface CertificateAmount {
  id: PersonFieldId
  label: string
  value: number
}

export interface Certificate {
  name: string
  /** Year of the income. Null when the certificate does not say. */
  year: number | null
  /** The income itself, next to amounts such as the tax withheld */
  mainId: PersonFieldId
  amounts: CertificateAmount[]
  /** Amounts that Magifin does not use yet */
  notRead: number[]
  /** How many amounts could not be read with certainty */
  unsure: number
}

export type CertificateOwner = "you" | "partner"
/** Two employers give two certificates, which are added up */
export type CertificateMode = "replace" | "add"

/** What the answers say today about the amounts of a certificate */
export function currentAmount(answers: WizardAnswers, owner: CertificateOwner, id: PersonFieldId): number | undefined {
  const { you, partner } = peopleOf(answers, () => {})
  return (owner === "you" ? you : partner)?.[id]
}

/**
 * Null when the person has to say whether the certificate replaces what is there or comes on top of
 * it. Without an amount of its own yet, it always comes on top: the tax withheld may already hold
 * the part of another certificate.
 */
export function defaultMode(answers: WizardAnswers, owner: CertificateOwner, certificate: Certificate): CertificateMode | null {
  const current = currentAmount(answers, owner, certificate.mainId) ?? 0
  return current > 0 ? null : "add"
}

/** The certificate was probably added before */
export function isAlreadyCounted(answers: WizardAnswers, owner: CertificateOwner, { mainId, amounts }: Certificate): boolean {
  const main = amounts.find((amount) => amount.id === mainId)
  return main !== undefined && currentAmount(answers, owner, mainId) === main.value
}

export const newAmount = (current: number | undefined, value: number, mode: CertificateMode) =>
  mode === "add" ? Math.round(((current ?? 0) + value) * 100) / 100 : value

/** The answers with the certificate in them. Opens the questions that the amounts belong to. */
export function addCertificate(
  answers: WizardAnswers,
  amounts: CertificateAmount[],
  owner: CertificateOwner,
  mode: CertificateMode,
): WizardAnswers {
  const next = { ...answers }
  const people = peopleOf(next, (key, value) => {
    next[key] = value
  })
  const change = owner === "you" ? people.onYouChange : people.onPartnerChange
  for (const { id, value } of amounts) change(id, newAmount(currentAmount(answers, owner, id), value, mode))

  const has = (...ids: PersonFieldId[]) => amounts.some(({ id, value }) => ids.includes(id) && value > 0)
  if (has("directorPay")) {
    if (next.status !== "Independant") next.alsoSelfEmployed = true
    // Only withheld under the social security of employees
    if (has("directorContributionWithheld")) change("directorEmployee", 1)
  } else if (has("pensionSavings")) {
    next.pensionSaving = "Oui"
  } else if (next.status === "Independant") {
    next.alsoSalary = "Oui"
  }
  // Someone with one income in the household is not asked for the tax withheld of the partner
  if (owner === "partner" && isCouple(next) && !bothHaveSalary(next) && has("salary", "taxWithheld", "socialContributionWithheld")) {
    next.householdSituation = "CoupleDeuxRevenus"
  }
  next.noIncome = false
  return next
}
