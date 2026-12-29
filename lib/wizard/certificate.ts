import { bothHaveSalary, hasActivity, isCouple, type WizardAnswers } from "@/lib/wizard/answers"
import { peopleOf } from "@/lib/wizard/people"
import type { PersonFieldId } from "@/lib/wizard/person-fields"

/** Amounts of a tax certificate, before and after the user has checked them */

export interface CertificateAmount {
  id: PersonFieldId
  label: string
  /** Null when it was not found, or not read with certainty */
  value: number | null
  /** What it probably is, for the person to choose from */
  candidates: number[]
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
}

/** What a certificate that Magifin can read is about */
export const CERTIFICATE_IDS: PersonFieldId[] = [
  "salary",
  "pension",
  "unemployment",
  "sickness",
  "otherReplacement",
  "directorPay",
  "pensionSavings",
]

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
 * it. Without the income itself, an amount such as the tax withheld is a leftover of this certificate,
 * unless it belongs to another income: then the certificate comes on top.
 */
export function defaultMode(
  answers: WizardAnswers,
  owner: CertificateOwner,
  { mainId, amounts }: Certificate,
): CertificateMode | null {
  const has = (id: PersonFieldId) => (currentAmount(answers, owner, id) ?? 0) > 0
  if (has(mainId)) return null
  if (!amounts.some(({ id }) => has(id))) return "add"
  const hasOtherIncome = CERTIFICATE_IDS.some((id) => id !== mainId && id !== "pensionSavings" && has(id))
  if (!hasOtherIncome) return "replace"
  return answers.readCertificates.includes(mainId) ? null : "add"
}

/** The salary comes from a payslip of one month, and was not changed since */
export function isEstimatedSalary(answers: WizardAnswers, owner: CertificateOwner): boolean {
  const estimate = answers.salaryEstimates[owner]
  return estimate !== undefined && estimate > 0 && currentAmount(answers, owner, "salary") === estimate
}

/** The certificate was probably added before */
export function isAlreadyCounted(answers: WizardAnswers, owner: CertificateOwner, { mainId, amounts }: Certificate): boolean {
  const main = amounts.find((amount) => amount.id === mainId)
  return main !== undefined && main.value !== null && currentAmount(answers, owner, mainId) === main.value
}

export const newAmount = (current: number | undefined, value: number, mode: CertificateMode) =>
  mode === "add" ? Math.round(((current ?? 0) + value) * 100) / 100 : value

/** Question with the amounts of this certificate */
export function certificateStep({ mainId }: Certificate): string {
  if (mainId === "salary") return "revenu"
  if (mainId === "directorPay") return "activity"
  return mainId === "pensionSavings" ? "pension" : "otherIncome"
}

/** The answers with the certificate in them. An amount without a value changes nothing. Opens the questions that the amounts belong to. */
export function addCertificate(
  answers: WizardAnswers,
  amounts: CertificateAmount[],
  owner: CertificateOwner,
  mode: CertificateMode,
  /** From a payslip of one month instead of a certificate */
  isEstimate = false,
): WizardAnswers {
  const next = { ...answers }
  const people = peopleOf(next, (key, value) => {
    next[key] = value
  })
  const change = owner === "you" ? people.onYouChange : people.onPartnerChange
  for (const { id, value } of amounts) {
    if (value !== null) change(id, newAmount(currentAmount(answers, owner, id), value, mode))
  }

  const has = (...ids: PersonFieldId[]) => amounts.some(({ id, value }) => ids.includes(id) && (value ?? 0) > 0)
  if (has("directorPay")) {
    // The work as self-employed starts with this certificate, which says itself what Magifin can't use
    if (!hasActivity(next)) next.uncoveredCases ??= []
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
  next.readCertificates = CERTIFICATE_IDS.filter(
    (id) => (has(id) && !isEstimate) || answers.readCertificates.includes(id),
  )
  if (has("salary")) {
    // A certificate on top of an estimate: the total is still an estimate
    const staysEstimate = isEstimate || (mode === "add" && isEstimatedSalary(answers, owner))
    next.salaryEstimates = {
      ...answers.salaryEstimates,
      [owner]: staysEstimate ? currentAmount(next, owner, "salary") : undefined,
    }
  }
  return next
}

/** Links a kept copy to the certificate it holds. The certificate of a partner stays linked too. */
export function linkCopy(
  answers: WizardAnswers,
  { mainId }: Certificate,
  documentIds: string[],
  mode: CertificateMode,
): WizardAnswers {
  const before = mode === "replace" && !isCouple(answers) ? [] : (answers.keptDocuments[mainId] ?? [])
  const files = [...before.filter((id) => !documentIds.includes(id)), ...documentIds]
  return { ...answers, keptDocuments: { ...answers.keptDocuments, [mainId]: files } }
}
