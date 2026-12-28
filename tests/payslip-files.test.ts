import { readFileSync } from "node:fs"
import { join } from "node:path"
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs"
import { describe, expect, it } from "vitest"
import { extractCertificate } from "@/lib/tax-form/extract-certificate"
import type { PlacedText } from "@/lib/tax-form/extract"
import { extractPayslip } from "@/lib/tax-form/extract-payslip"
import { amountsOfPaper, startPayslip } from "@/lib/wizard/payslip"

/** Whole invented payslips, opened as the browser does. Each one has another layout, with many other lines. */
async function open(name: string): Promise<PlacedText[][]> {
  const data = new Uint8Array(readFileSync(join(__dirname, "fixtures/payslips", `${name}.pdf`)))
  const task = getDocument({ data, verbosity: 0 })
  const document = await task.promise
  const pages: PlacedText[][] = []
  for (let number = 1; number <= document.numPages; number++) {
    const { items } = await (await document.getPage(number)).getTextContent()
    pages.push(
      items.flatMap((item) =>
        "str" in item ? [{ text: item.str, x: item.transform[4], y: item.transform[5], width: item.width }] : [],
      ),
    )
  }
  await task.destroy()
  return pages
}

async function read(name: string) {
  const pages = await open(name)
  expect(extractCertificate(pages)).toBeNull()
  const payslip = extractPayslip(pages)
  if (!payslip) throw new Error(`${name} is not read as a payslip`)
  const { gross, taxable, withheld, contribution } = payslip.amounts
  return { payslip, amounts: [gross.value, taxable.value, withheld.value, contribution.value] }
}

describe("payslips as files", () => {
  it.each([
    ["1-employe-colonnes-et-cumuls", 11, "employee", [3_650, 3_335.39, 812.37, 34.61]],
    ["2-ouvrier-a-l-heure", 11, "worker", [3_017.85, 2_705.96, 323.69, 26.2]],
    ["3-bediende-neerlandais", 11, "employee", [3_305, 2_877.04, 498.12, 27.15]],
    ["5-double-pecule-seul", 5, "employee", [3_358, 2_952.5, 1_371.14, null]],
    ["6-tableau-avec-points", 10, "employee", [2_927.4, 2_611.5, 600, 26.7]],
  ])("reads %s", async (name, month, worker, expected) => {
    const { payslip, amounts } = await read(name)
    expect(amounts).toEqual(expected)
    expect(payslip).toMatchObject({ month, year: 2026, worker, extra: null })
  })

  it("keeps a bonus apart from the salary on the same payslip", async () => {
    const { payslip, amounts } = await read("4-employe-decembre-avec-prime")
    expect(amounts).toEqual([null, 3_335.39, 812.37, 34.61])
    expect(payslip.amounts.gross.candidates).toEqual([3_650, 7_300])
    expect(payslip.extra).toEqual({ id: "bonus", taxable: 3_172.94, withheld: 1_473.51 })
    expect(startPayslip(payslip)).toMatchObject({
      bonus: { isPaid: true, isRead: true, taxable: 3_172.94, withheld: 1_473.51 },
      holidayPay: { isPaid: null },
    })
  })
})

describe("the payslip of holiday pay or a bonus", () => {
  it("takes its amounts, without those of the salary", async () => {
    const usual = startPayslip((await read("1-employe-colonnes-et-cumuls")).payslip).amounts
    const alone = (await read("5-double-pecule-seul")).payslip
    expect(amountsOfPaper(alone, false, usual)).toEqual({ taxable: 2_952.5, withheld: 1_371.14 })

    const apart = (await read("4-employe-decembre-avec-prime")).payslip
    expect(amountsOfPaper(apart, false, usual)).toEqual({ taxable: 3_172.94, withheld: 1_473.51 })

    const total = {
      ...alone,
      amounts: { ...alone.amounts, taxable: { value: 6_508.33, candidates: [] }, withheld: { value: 2_285.88, candidates: [] } },
    }
    expect(amountsOfPaper(total, true, usual)).toEqual({ taxable: 3_172.94, withheld: 1_473.51 })
  })

  it("asks for the amounts when nothing is left without the salary", async () => {
    const { payslip } = await read("1-employe-colonnes-et-cumuls")
    const usual = startPayslip(payslip).amounts
    expect(amountsOfPaper(payslip, true, usual)).toEqual({ taxable: null, withheld: null })
    expect(amountsOfPaper(payslip, true, { ...usual, taxable: null })).toEqual({ taxable: null, withheld: null })
    expect(amountsOfPaper(payslip, true, { ...usual, taxable: 4_000 })).toEqual({ taxable: null, withheld: null })
    const holidayPay = (await read("5-double-pecule-seul")).payslip
    expect(amountsOfPaper(holidayPay, true, { ...usual, taxable: 2_705.96, withheld: 323.69 })).toEqual({ taxable: null, withheld: null })
  })
})
