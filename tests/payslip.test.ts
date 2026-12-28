import { describe, expect, it } from "vitest"
import { getNeededDocuments } from "@/lib/dashboard-items"
import type { PlacedText } from "@/lib/tax-form/extract"
import { extractPayslip, extractScannedPayslip } from "@/lib/tax-form/extract-payslip"
import { withDefaultAnswers } from "@/lib/wizard/answers"
import { addCertificate, isEstimatedSalary } from "@/lib/wizard/certificate"
import {
  estimateExtra,
  estimateYear,
  readsPayslips,
  startPayslip,
  toCertificateAmounts,
  type PayslipAnswers,
  type PayslipYear,
} from "@/lib/wizard/payslip"
import { readAnswers } from "@/lib/wizard/read-answers"

/** Invented payslips. Each line is [text, x][]. */
const page = (...lines: [string, number][][]): PlacedText[] =>
  lines.flatMap((line, index) => line.map(([text, x]) => ({ text, x, y: 700 - index * 14, width: text.length * 5 })))
const values = (pages: PlacedText[][]) => {
  const payslip = extractPayslip(pages)
  if (!payslip) throw new Error("not a payslip")
  return Object.fromEntries(Object.entries(payslip.amounts).map(([id, { value }]) => [id, value]))
}

/** Same lines and amounts as the example of an employee in the brochure of the CSC, December 2026 */
const list = page(
  [["Fiche de paie", 40], ["Période du 01/12/2026 au 31/12/2026", 300]],
  [["Commission paritaire auxiliaire pour employés", 40], ["Entrée en service 01/03/2019", 300]],
  [["Salaire brut", 40], ["3.017,85", 450]],
  [["Cotisation ONSS", 40], ["13,07 %", 300], ["-394,43", 450]],
  [["Bonus à l'emploi", 40], ["105,65", 450]],
  [["Imposable", 40], ["2.729,07", 450]],
  [["Précompte", 40], ["professionnel", 95], ["2.729,07", 300], ["-470,58", 450]],
  [["Bonus fiscal à l'emploi", 40], ["35,01", 450]],
  [["Cotisation spéciale sécurité sociale", 40], ["-23,54", 450]],
  [["Cumul imposable", 40], ["32.748,84", 450]],
  [["Net à payer", 40], ["2.300,76", 450]],
)
const listAmounts = { gross: 3_017.85, taxable: 2_729.07, withheld: 470.58, contribution: 23.54 }

describe("reading a payslip", () => {
  it("finds the amounts by their name, and the month", () => {
    expect(values([list])).toEqual(listAmounts)
    expect(extractPayslip([list])).toMatchObject({ month: 12, year: 2026, worker: "employee" })
  })

  it("reads titles above their amounts", () => {
    const table = page(
      [["Décompte de paie", 40], ["Novembre 2026", 300], ["Ouvrier", 450]],
      [["Brut", 40], ["Imposable", 150], ["Précompte prof.", 260], ["Cotis. spéciale", 380], ["Net à payer", 490]],
      [["3.017,85", 40], ["2.705,96", 150], ["323,69", 260], ["26,20", 380], ["2.413,57", 490]],
    )
    expect(values([table])).toEqual({ gross: 3_017.85, taxable: 2_705.96, withheld: 323.69, contribution: 26.2 })
    expect(extractPayslip([table])).toMatchObject({ month: 11, year: 2026, worker: "worker" })
  })

  it("reads several names on one line, also in Dutch", () => {
    const dutch = page(
      [["Loonbrief mei 2026", 40], ["bediende", 300]],
      [["Brutoloon", 40], ["3.500,00", 120], ["Belastbaar", 300], ["3.042,55", 400]],
      [["Bedrijfsvoorheffing", 40], ["690,12", 160], ["Bijzondere bijdrage sociale zekerheid", 300], ["30,94", 520]],
      [["Netto", 40], ["2.321,49", 160]],
    )
    expect(values([dutch])).toEqual({ gross: 3_500, taxable: 3_042.55, withheld: 690.12, contribution: 30.94 })
    expect(extractPayslip([dutch])).toMatchObject({ month: 5, year: 2026, worker: "employee" })
  })

  it("never chooses between two amounts", () => {
    const { amounts } = extractPayslip([page([["Imposable", 40], ["150,00", 450]]), list])!
    expect(amounts.taxable).toEqual({ value: null, candidates: [150, 2_729.07] })
  })

  it("does not take the first day at work for the month", () => {
    const unclear = page(
      [["Fiche de paie", 40], ["mars 2019", 200], ["décembre 2026", 300]],
      [["Imposable", 40], ["2.729,07", 450]],
      [["Précompte", 40], ["470,58", 450]],
    )
    expect(extractPayslip([unclear])).toMatchObject({ month: null, year: null })
  })

  it("refuses other documents", () => {
    expect(extractPayslip([page([["Compte individuel 2026", 40]]), list])).toBeNull()
    expect(extractPayslip([page([["Facture", 40]], [["Net à payer", 40], ["100,00", 200]])])).toBeNull()
  })

  it("only proposes what differs between the two readings of a photo", () => {
    const other = list.map((item) => (item.text === "-470,58" ? { ...item, text: "-476,58" } : item))
    const payslip = extractScannedPayslip([list], [other])!
    expect(payslip.amounts.taxable.value).toBe(2_729.07)
    expect(payslip.amounts.withheld).toEqual({ value: null, candidates: [470.58, 476.58] })
  })
})

const employee: PayslipAnswers = {
  ...startPayslip(null),
  amounts: { gross: 3_500, taxable: 3_042.55, withheld: 690, contribution: 30 },
  worker: "employee",
  isUsualMonth: true,
  isWholeYear: true,
  holidayPay: { isPaid: false },
  bonus: { isPaid: false },
}
const total = (answers: PayslipAnswers) => {
  const year = estimateYear(answers, 2027)
  if ("missing" in year) throw new Error(year.missing)
  return year
}

describe("from a month to a year", () => {
  it("only reads payslips for a year with payroll rules", () => {
    expect([2025, 2026, 2027].filter(readsPayslips)).toEqual([2027])
  })

  it("multiplies a usual month by the months worked", () => {
    expect(total(employee)).toMatchObject({ salary: 36_510.6, taxWithheld: 8_280, contribution: 360 })
    expect(total({ ...employee, isWholeYear: false, firstMonth: 4, lastMonth: 12 })).toMatchObject({ salary: 27_382.95, taxWithheld: 6_210 })
  })

  it("adds the double holiday pay and the year-end bonus, with more tax withheld", () => {
    const year = total({ ...employee, holidayPay: { isPaid: true }, bonus: { isPaid: true } })
    // 92% of 3 500, minus 13.07% on 85% of it. The year is 36 510,60: 42,39% and 46,44%.
    expect(year.parts[1]).toEqual({ id: "holidayPay", taxable: 2_831.17, withheld: 1_200.13 })
    expect(year.parts[2]).toEqual({ id: "bonus", taxable: 3_042.55, withheld: 1_412.96 })
    expect(year.salary).toBe(42_384.32)
  })

  it("counts a year-end bonus for the months worked", () => {
    const answers = { ...employee, isWholeYear: false, firstMonth: 7, lastMonth: 12 }
    expect(estimateExtra("bonus", answers, 2027)?.taxable).toBe(1_521.28)
  })

  it("lets the amounts of the real payslip win", () => {
    const year = total({ ...employee, bonus: { isPaid: true, taxable: 2_000, withheld: 900 } })
    expect(year).toMatchObject({ salary: 38_510.6, taxWithheld: 9_180 })
  })

  it("leaves out the four weeks that a holiday fund pays to a blue-collar worker", () => {
    const worker: PayslipAnswers = { ...employee, worker: "worker" }
    expect(total(worker).salary).toBe(33_710.17)
    expect(estimateExtra("holidayPay", worker, 2027)).toBeNull()
    expect(estimateYear({ ...worker, holidayPay: { isPaid: true } }, 2027)).toHaveProperty("missing")
    expect(total({ ...worker, holidayPay: { isPaid: true, taxable: 4_500, withheld: 900 } }).salary).toBe(38_210.17)
  })

  it("does not guess the extra payments of a civil servant", () => {
    expect(estimateExtra("bonus", { ...employee, worker: "official" }, 2027)).toBeNull()
  })

  it("asks for what is missing instead of showing a wrong year", () => {
    const { amounts } = employee
    const missing: PayslipAnswers[] = [
      startPayslip(null),
      { ...employee, amounts: { ...amounts, withheld: null } },
      { ...employee, amounts: { ...amounts, withheld: 4_000 } },
      { ...employee, isUsualMonth: false },
      { ...employee, isWholeYear: null },
      { ...employee, isWholeYear: false, firstMonth: 9, lastMonth: 3 },
      { ...employee, worker: null },
      { ...employee, bonus: { isPaid: null } },
      { ...employee, bonus: { isPaid: true, taxable: null } },
      { ...employee, amounts: { ...amounts, gross: null }, bonus: { isPaid: true } },
    ]
    for (const answers of missing) expect(estimateYear(answers, 2027)).toHaveProperty("missing")
  })
})

describe("the estimate in the answers", () => {
  const empty = withDefaultAnswers({ taxYear: 2027, status: "Salarie", householdSituation: "Isole" })
  const amounts = toCertificateAmounts(total(employee) as PayslipYear)
  const stateOf = (answers: typeof empty) => getNeededDocuments(answers).find((doc) => doc.id === "salary")?.state

  it("is shown as an estimate, and survives saving", () => {
    const next = addCertificate(empty, amounts, "you", "add", true)
    expect(next).toMatchObject({ annualGrossIncome: 36_510.6, taxesAlreadyPaid: 8_280, readCertificates: [] })
    expect(isEstimatedSalary(next, "you")).toBe(true)
    expect(stateOf(next)).toBe("estimated")
    expect(readAnswers(JSON.parse(JSON.stringify(next)))).toEqual(next)
  })

  it("stops being an estimate when the person or the yearly certificate changes it", () => {
    const next = addCertificate(empty, amounts, "you", "add", true)
    expect(stateOf({ ...next, annualGrossIncome: 40_000 })).toBe("typed")
    const certificate = [{ id: "salary" as const, label: "", value: 41_000, candidates: [] }]
    expect(stateOf(addCertificate(next, certificate, "you", "replace"))).toBe("certificate")
    expect(stateOf(addCertificate(next, certificate, "you", "add"))).toBe("estimated")
  })

  it("does not accept a broken estimate", () => {
    expect(readAnswers({ ...empty, salaryEstimates: { you: "x", evil: 3 } })?.salaryEstimates).toEqual({})
  })
})
