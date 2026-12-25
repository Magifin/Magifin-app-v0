import type { CertificateContent } from "@/lib/tax-form/extract-certificate"
import type { Certificate } from "@/lib/wizard/certificate"
import {
  ACTIVITY_FIELDS,
  OTHER_INCOME_GROUPS,
  PENSION_FIELD,
  SALARY_FIELDS,
  type PersonFieldId,
} from "@/lib/wizard/person-fields"

/*
 * What Magifin reads on each tax certificate, by the last three digits of the code. Source: the
 * official explanations of the return, which say next to which code each amount is printed.
 * Server only: the codes must not reach the browser.
 */

interface CertificateRules {
  name: string
  /** The first field is the income itself */
  codes: Partial<Record<PersonFieldId, number[]>>
  /** Taxable amounts that the certificate can have, but that have no question of their own yet */
  notRead?: number[]
}

const WITHHELD = [286]

const CERTIFICATES: Record<number, CertificateRules> = {
  10: {
    name: "Fiche de salaire 281.10",
    codes: {
      salary: [250],
      taxWithheld: WITHHELD,
      socialContributionWithheld: [287],
      commutingOther: [254],
      resultBonus: [242],
      overtimeBaseA: [233],
      overtimeBaseB: [234],
      workBonusA: [284],
      workBonusB: [360],
      holidayPay: [251],
      arrears: [252],
      severancePay: [308],
      casualWork: [263],
      flexiJob: [262],
      sportPay: [277],
      otherReplacement: [271],
    },
  },
  11: {
    name: "Fiche de pension 281.11",
    codes: { pension: [228, 229, 211], taxWithheld: [225] },
    notRead: [212, 216, 316],
  },
  12: {
    name: "Fiche de la mutuelle 281.12",
    codes: { sickness: [266], taxWithheld: WITHHELD },
    notRead: [268, 303],
  },
  13: {
    name: "Fiche de chômage 281.13",
    codes: { unemployment: [260], taxWithheld: WITHHELD },
    notRead: [261, 264, 265, 304],
  },
  14: {
    name: "Fiche d'indemnités 281.14",
    codes: { otherReplacement: [269, 270], pension: [211], taxWithheld: [...WITHHELD, 225] },
    notRead: [212, 216, 272, 302],
  },
  17: {
    name: "Fiche de complément d'entreprise 281.17",
    codes: { otherReplacement: [281, 235, 327], taxWithheld: WITHHELD },
    notRead: [236, 282, 340],
  },
  18: {
    name: "Fiche d'indemnités 281.18",
    codes: { otherReplacement: [269, 270, 271], taxWithheld: WITHHELD },
    notRead: [272, 293, 295, 301, 302, 309, 322, 339],
  },
  20: {
    name: "Fiche de dirigeant 281.20",
    codes: {
      directorPay: [400, 401],
      directorTaxWithheld: [407],
      directorContributions: [405],
      directorContributionWithheld: [409],
    },
    notRead: [402, 418, 422, 428, 429, 431],
  },
  60: { name: "Attestation d'épargne pension 281.60", codes: { pensionSavings: [361] } },
}

const FIELDS = [
  ...SALARY_FIELDS,
  ...OTHER_INCOME_GROUPS.flatMap((group) => group.fields),
  ...ACTIVITY_FIELDS,
  { ...PENSION_FIELD, label: "Épargne pension" },
]

/** The amount next to each code. A code with two different amounts is left out. */
function readSide(rows: CertificateContent["rows"], side: "left" | "right", known: Set<number>) {
  const values = new Map<number, number>()
  const unsure = new Set<number>()
  for (const row of rows) {
    const code = row[side]
    if (code === null || !known.has(code)) continue
    // The same certificate is often printed twice in one file
    if (values.has(code) && values.get(code) !== row.amount) unsure.add(code)
    values.set(code, row.amount)
  }
  for (const code of unsure) values.delete(code)
  return { values, unsure: unsure.size, found: values.size + unsure.size }
}

export type CertificateReading = { certificate: Certificate } | { error: string }

/** Never guesses: what is not clear is left for the person to fill in */
export function toCertificate({ kind, year, rows }: CertificateContent): CertificateReading {
  const rules = CERTIFICATES[kind]
  if (!rules) {
    return { error: `Magifin ne lit pas encore la fiche 281.${String(kind).padStart(2, "0")}. Indiquez ses montants dans le questionnaire.` }
  }
  const known = new Set([...Object.values(rules.codes).flat(), ...(rules.notRead ?? [])])
  const left = readSide(rows, "left", known)
  const right = readSide(rows, "right", known)
  const [best, other] = left.found >= right.found ? [left, right] : [right, left]
  const isSame = [...best.values].every(([code, amount]) => other.values.get(code) === amount)
  const isClear = best.found > other.found || (best.found > 0 && isSame)
  if (!isClear) {
    return {
      error: `Nous avons reconnu votre document (${rules.name}), mais pas ses montants. Indiquez-les dans le questionnaire.`,
    }
  }

  const amounts = (Object.entries(rules.codes) as [PersonFieldId, number[]][]).flatMap(([id, codes]) => {
    const filled = codes.filter((code) => best.values.has(code))
    const value = Math.round(filled.reduce((sum, code) => sum + best.values.get(code)!, 0) * 100) / 100
    // Zero withheld is an answer. Any other zero is an empty line.
    if (!filled.length || (value === 0 && id !== "socialContributionWithheld")) return []
    return [{ id, label: FIELDS.find((field) => field.id === id)!.label, value }]
  })
  return {
    certificate: {
      name: rules.name,
      year,
      mainId: Object.keys(rules.codes)[0] as PersonFieldId,
      amounts,
      notRead: (rules.notRead ?? []).flatMap((code) => best.values.get(code) || []),
      unsure: best.unsure,
    },
  }
}
