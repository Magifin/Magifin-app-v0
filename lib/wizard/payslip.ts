import payroll2026 from "@/lib/fiscal/belgium/data/payroll-2026.json"
import type { Payslip, PayslipAmountId, PayslipExtra, WorkerKind } from "@/lib/tax-form/extract-payslip"
import type { CertificateAmount } from "@/lib/wizard/certificate"

/** From the payslip of one month to an estimate of the whole year, until the certificate 281.10 is there */

const RULES = [payroll2026]

/** A payslip only helps for a year whose certificate 281.10 may not exist yet, and whose rules are known */
export const readsPayslips = (taxYear: number) => RULES.some((rules) => rules.incomeYear === taxYear - 1)

const rulesOf = (taxYear: number) => {
  const rules = RULES.find(({ incomeYear }) => incomeYear === taxYear - 1)
  if (!rules) throw new Error(`No payroll rules for declaration year ${taxYear}`)
  return rules
}

/** Undefined: not changed by the person, so the estimate counts. Null: emptied. */
type Typed = number | null | undefined

export interface ExtraPay {
  isPaid: boolean | null
  /** From the payslip of this payment, so not an estimate of Magifin */
  isRead?: boolean
  taxable?: Typed
  withheld?: Typed
}

export interface PayslipAnswers {
  amounts: Record<PayslipAmountId, number | null>
  worker: WorkerKind | null
  isUsualMonth: boolean | null
  isWholeYear: boolean | null
  /** 1 to 12, when it was not the whole year */
  firstMonth: number | null
  lastMonth: number | null
  /** Double holiday pay. For a blue-collar worker: all holiday pay, from the holiday fund. */
  holidayPay: ExtraPay
  /** Year-end bonus, or 13th month */
  bonus: ExtraPay
}

export const EXTRA_IDS = ["holidayPay", "bonus"] as const
export type ExtraId = (typeof EXTRA_IDS)[number]

const readExtra = (id: ExtraId, extra: PayslipExtra | null | undefined): ExtraPay =>
  extra?.id === id ? { isPaid: true, isRead: true, taxable: extra.taxable, withheld: extra.withheld } : { isPaid: null }

export const startPayslip = (payslip: Payslip | null): PayslipAnswers => ({
  amounts: {
    gross: payslip?.amounts.gross.value ?? null,
    taxable: payslip?.amounts.taxable.value ?? null,
    withheld: payslip?.amounts.withheld.value ?? null,
    contribution: payslip?.amounts.contribution.value ?? null,
  },
  worker: payslip?.worker ?? null,
  isUsualMonth: null,
  isWholeYear: null,
  firstMonth: null,
  lastMonth: null,
  holidayPay: readExtra("holidayPay", payslip?.extra),
  bonus: readExtra("bonus", payslip?.extra),
})

const toCents = (value: number) => Math.round(value * 100) / 100

/**
 * The amounts of a bonus or holiday pay on its own payslip. When the salary of the month is in the same total,
 * the amounts of a usual month go off. Null: not read with certainty, so the person fills them in.
 */
export function amountsOfPaper(
  paper: Payslip,
  withSalary: boolean,
  usual: PayslipAnswers["amounts"],
): { taxable: number | null; withheld: number | null } {
  if (paper.extra) return { taxable: paper.extra.taxable, withheld: paper.extra.withheld }
  const without = (total: number | null, month: number | null) => {
    if (!withSalary || total === null) return total
    const rest = month === null ? null : toCents(total - month)
    return rest !== null && rest >= 0 ? rest : null
  }
  const taxable = without(paper.amounts.taxable.value, usual.taxable)
  const withheld = without(paper.amounts.withheld.value, usual.withheld)
  // Nothing left, or more tax than income: the salary was not on this payslip, or the amounts are not right
  const isWrong = taxable === null ? withSalary : withheld !== null && withheld >= taxable
  if (isWrong) return { taxable: null, withheld: null }
  return { taxable, withheld }
}

/** Null until the question about the year is answered */
export function monthsWorked({ isWholeYear, firstMonth, lastMonth }: PayslipAnswers): number | null {
  if (isWholeYear) return 12
  if (isWholeYear === null || firstMonth === null || lastMonth === null || lastMonth < firstMonth) return null
  return lastMonth - firstMonth + 1
}

/**
 * What an extra payment probably is. Null when Magifin can't know: the holiday fund of a blue-collar worker
 * and the rules of a civil servant are different, so the person takes these amounts from their own paper.
 */
export function estimateExtra(id: ExtraId, answers: PayslipAnswers, taxYear: number): { taxable: number; withheld: number } | null {
  const { gross, taxable } = answers.amounts
  const months = monthsWorked(answers)
  if (!gross || !taxable || !months || !answers.worker || answers.worker === "official") return null
  if (id === "holidayPay" && answers.worker === "worker") return null
  const rules = rulesOf(taxYear)
  const { employeeContribution: contribution } = rules
  const pay =
    id === "holidayPay"
      ? gross * (rules.doubleHolidayPay - rules.doubleHolidayPayWithContribution * contribution)
      : ((gross * months) / 12) * (1 - contribution * (answers.worker === "worker" ? 1.08 : 1))
  const normalYear = taxable * 12
  const rate = rules.withheldOnExtras.find(({ upTo }) => upTo === null || normalYear <= upTo)![id]
  return { taxable: toCents(pay), withheld: toCents(pay * rate) }
}

/** The amounts of an extra payment: what the person typed, or else the estimate */
export function extraAmounts(id: ExtraId, answers: PayslipAnswers, taxYear: number) {
  const typed = answers[id]
  const estimate = estimateExtra(id, answers, taxYear)
  return {
    taxable: typed.taxable === undefined ? (estimate?.taxable ?? null) : typed.taxable,
    withheld: typed.withheld === undefined ? (estimate?.withheld ?? null) : typed.withheld,
    isEstimate: estimate !== null && typed.taxable === undefined && typed.withheld === undefined,
  }
}

export interface PayslipYear {
  /** What the total is made of */
  parts: { id: "salary" | ExtraId; taxable: number; withheld: number }[]
  salary: number
  taxWithheld: number
  contribution: number | null
}

/** The whole year, or what the person still has to answer first */
export function estimateYear(answers: PayslipAnswers, taxYear: number): PayslipYear | { missing: string } {
  const { taxable, withheld, contribution } = answers.amounts
  if (!taxable) return { missing: "Indiquez le montant imposable de votre fiche de paie." }
  if (withheld === null) return { missing: "Indiquez le précompte professionnel de votre fiche de paie, ou 0." }
  if (withheld >= taxable) return { missing: "Vérifiez vos montants : le précompte est plus élevé que l'imposable." }
  if (answers.isUsualMonth === null) return { missing: "Dites si cette fiche montre un mois complet." }
  if (!answers.isUsualMonth) return { missing: "Choisissez la fiche d'un mois complet, ou corrigez les montants puis répondez « Oui »." }
  if (answers.isWholeYear === null) return { missing: "Dites si vous travaillez chez cet employeur toute l'année." }
  const months = monthsWorked(answers)
  if (!months) return { missing: "Choisissez le premier et le dernier mois. Le dernier ne peut pas être avant le premier." }
  if (!answers.worker) return { missing: "Dites si vous êtes employé, ouvrier ou fonctionnaire nommé." }

  const rules = rulesOf(taxYear)
  const isFundPaid = answers.worker === "worker" && months === 12
  const paidMonths = isFundPaid ? (months * (rules.weeksInYear - rules.holidayWeeks)) / rules.weeksInYear : months
  const parts: PayslipYear["parts"] = [
    { id: "salary", taxable: toCents(taxable * paidMonths), withheld: toCents(withheld * paidMonths) },
  ]
  for (const id of EXTRA_IDS) {
    const { isPaid } = answers[id]
    if (isPaid === null) {
      return { missing: id === "bonus" ? "Dites si vous recevez une prime de fin d'année." : "Dites si vous recevez un pécule de vacances." }
    }
    if (!isPaid) continue
    const extra = extraAmounts(id, answers, taxYear)
    if (extra.taxable === null || extra.withheld === null) {
      return {
        missing: `Complétez les deux montants ${id === "bonus" ? "de votre prime de fin d'année" : "de votre pécule de vacances"}, ou répondez « Non ».`,
      }
    }
    parts.push({ id, taxable: extra.taxable, withheld: extra.withheld })
  }
  const sum = (key: "taxable" | "withheld") => toCents(parts.reduce((total, part) => total + part[key], 0))
  return {
    parts,
    salary: sum("taxable"),
    taxWithheld: sum("withheld"),
    contribution: contribution === null ? null : toCents(contribution * paidMonths),
  }
}

/** The estimate as the amounts of a certificate, to add it to the answers in the same way */
export const toCertificateAmounts = (year: PayslipYear): CertificateAmount[] => [
  { id: "salary", label: "Salaire imposable", value: year.salary, candidates: [] },
  { id: "taxWithheld", label: "Précompte professionnel", value: year.taxWithheld, candidates: [] },
  { id: "socialContributionWithheld", label: "Cotisation spéciale de sécurité sociale", value: year.contribution, candidates: [] },
]
