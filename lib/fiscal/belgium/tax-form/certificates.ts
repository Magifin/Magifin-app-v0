import type { CertificateContent } from "@/lib/tax-form/extract-certificate"
import type { Certificate, CertificateAmount } from "@/lib/wizard/certificate"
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

/** Printed on nearly every certificate, so asked when they were not found */
const USUAL: PersonFieldId[] = ["taxWithheld", "socialContributionWithheld", "directorTaxWithheld", "directorContributions"]

/** The amount next to each code, or the possible amounts when there is a doubt */
function readSide(rows: CertificateContent["rows"], side: "left" | "right", known: Set<number>) {
  const found = new Map<number, { sure: Set<number>; doubtful: Set<number> }>()
  for (const row of rows) {
    const code = row[side]
    if (code === null || !known.has(code)) continue
    const amounts = found.get(code) ?? { sure: new Set(), doubtful: new Set() }
    amounts[row.isSure ? "sure" : "doubtful"].add(row.amount)
    found.set(code, amounts)
  }
  const values = new Map<number, number>()
  const candidates = new Map<number, number[]>()
  for (const [code, { sure, doubtful }] of found) {
    // The same certificate is often printed twice in one file
    if (sure.size === 1) values.set(code, [...sure][0])
    else candidates.set(code, [...(sure.size ? sure : doubtful)])
  }
  return { values, candidates, found: found.size }
}

export type CertificateReading = { certificate: Certificate } | { error: string }

/** Never guesses: an amount that is not clear stays empty, for the person to fill in */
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
  const isClear = best.found > other.found || isSame
  const { values, candidates } = isClear ? best : readSide([], "left", known)

  const mainId = Object.keys(rules.codes)[0] as PersonFieldId
  const amounts: CertificateAmount[] = (Object.entries(rules.codes) as [PersonFieldId, number[]][]).flatMap(([id, codes]): CertificateAmount[] => {
    const { label } = FIELDS.find((field) => field.id === id)!
    const isUsual = id === mainId || USUAL.includes(id)
    const filled = codes.filter((code) => values.has(code))
    const doubtful = codes.filter((code) => candidates.has(code))
    if (doubtful.length) {
      const isAlone = doubtful.length === 1 && !filled.length
      return [{ id, label, value: null, candidates: isAlone ? candidates.get(doubtful[0])!.slice(0, 3) : [] }]
    }
    const value = filled.length ? Math.round(filled.reduce((sum, code) => sum + values.get(code)!, 0) * 100) / 100 : null
    // Any other zero is an empty line
    return value || isUsual ? [{ id, label, value, candidates: [] }] : []
  })
  return {
    certificate: {
      name: rules.name,
      year,
      mainId,
      amounts,
      notRead: (rules.notRead ?? []).flatMap((code) => values.get(code) || []),
    },
  }
}
