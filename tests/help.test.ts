import { describe, expect, it } from "vitest"
import { FAQ, MAIN_QUESTIONS } from "@/lib/faq"
import { questionsFor, searchHelp } from "@/lib/help"
import { PENSION_HIGH, PENSION_MAX, PENSION_OFFICIAL_UNTIL } from "@/lib/pension-rule"

const first = (text: string) => searchHelp(text)[0]?.question.replace(/\u00A0/g, " ")

describe("help box", () => {
  it.each([
    ["supprimer mon compte", "Comment supprimer mes données ?"],
    ["Où est mon profil ?", "Où est mon profil ?"],
    ["frais réels", "Frais professionnels : forfait ou frais réels ?"],
    ["epargne pension maximum", "Épargne pension : combien puis-je verser ?"],
    ["simplifiée", "J'ai reçu une déclaration simplifiée. Dois-je faire quelque chose ?"],
    ["gratuit", "Est-ce vraiment gratuit ?"],
  ])("finds an answer for %s", (typed, question) => expect(first(typed)).toBe(question))

  it("says nothing when no answer fits", () => {
    expect(searchHelp("xylophone")).toEqual([])
    expect(searchHelp("comment je dois")).toEqual([])
  })

  it("shows questions that fit the page", () => {
    const titles = new Set(FAQ.map(({ title }) => title))
    expect(titles.size).toBe(FAQ.length)
    for (const path of ["/wizard", "/results", "/dashboard/documents", "/dashboard/assurances", "/assurances", "/offres", "/dashboard/simulations/1"]) {
      expect(questionsFor(path), path).not.toEqual(MAIN_QUESTIONS)
      expect(questionsFor(path).length, path).toBeGreaterThan(1)
    }
    expect(questionsFor("/")).toEqual(MAIN_QUESTIONS)
  })

  it("gives the pension maximums of the rules, with their year", () => {
    const { answer } = searchHelp("épargne pension maximum")[0]
    const plain = answer.replace(/\s/g, "")
    for (const part of [PENSION_OFFICIAL_UNTIL, PENSION_MAX, PENSION_HIGH.max]) expect(plain).toContain(String(part))
  })
})
