import { describe, expect, it } from "vitest"
import { getNeededDocuments, linkPaper } from "@/lib/dashboard-items"
import { PAPER_IDS, withDefaultAnswers } from "@/lib/wizard/answers"
import { readAnswers } from "@/lib/wizard/read-answers"

const FILE = "11111111-1111-4111-8111-111111111111"
const OTHER = "22222222-2222-4222-8222-222222222222"

describe("papers that Magifin keeps without reading them", () => {
  const answers = withDefaultAnswers({ status: "Salarie", hasDividends: "Oui", you: { dividendTaxWithheld: 100 } })

  it("links the file to the paper and leaves the amounts alone", () => {
    const linked = linkPaper(linkPaper(answers, "dividends", FILE), "dividends", FILE)
    expect(linked).toEqual({ ...answers, keptDocuments: { dividends: [FILE] } })
    expect(linkPaper(linked, "dividends", OTHER).keptDocuments.dividends).toEqual([FILE, OTHER])
    expect(getNeededDocuments(linked).find(({ id }) => id === "dividends")).toMatchObject({
      fileIds: [FILE],
      state: "typed",
    })
  })

  it("survives a save, for every paper that can be linked", () => {
    for (const id of PAPER_IDS) {
      expect(readAnswers(linkPaper(answers, id, FILE))?.keptDocuments).toEqual({ [id]: [FILE] })
    }
  })
})

describe("the papers on the page Documents", () => {
  it("say what they are about and where to find them", () => {
    const papers = getNeededDocuments(
      withDefaultAnswers({ status: "Salarie", pensionSaving: "Oui", pensionSavingAmount: 990 }),
    )
    expect(papers).toMatchObject([
      { id: "salary", theme: "Revenus", source: "De votre employeur", state: "missing" },
      { id: "pensionSavings", theme: "Épargne", state: "typed" },
    ])
  })
})
