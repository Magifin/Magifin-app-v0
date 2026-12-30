import { FAQ, MAIN_QUESTIONS, type Question } from "@/lib/faq"
import { INSURANCE_URL, PUBLIC_INSURANCE_URL } from "@/lib/offers"

/** The part of the questions that fits each page. The first address that matches wins. */
const PARTS: [path: string, title: string][] = [
  ["/wizard", "Commencer"],
  ["/import", "Commencer"],
  ["/results", "Votre résultat"],
  ["/dashboard/simulations", "Votre résultat"],
  ["/dashboard/optimisation", "Votre déclaration"],
  ["/dashboard/documents", "Vos documents et vos données"],
  ["/dashboard/profil", "Vos documents et vos données"],
  ["/offres", "Les prix"],
  [INSURANCE_URL, "Les assurances"],
  [PUBLIC_INSURANCE_URL, "Les assurances"],
]

const SHOWN = 4

/** The questions to show before someone types */
export function questionsFor(pathname: string): Question[] {
  const title = PARTS.find(([path]) => pathname.startsWith(path))?.[1]
  return (FAQ.find((part) => part.title === title)?.items ?? MAIN_QUESTIONS).slice(0, SHOWN)
}

const ALL = [...new Map(FAQ.flatMap(({ items }) => items).map((item) => [item.question, item])).values()]

/** Words that say nothing about the subject */
const EMPTY_WORDS = new Set(
  "a ai au aux avec ce ces cette combien comment dans de des dois doit du elle en est et faire faut il ils je l la le les leur ma mais mes moi mon ne nous on ou par pas peut peux pour pourquoi puis qu que quel quelle quelles quels qui quoi sa se ses si son sont sur ta te tes ton tu un une vos votre vous y magifin".split(" "),
)

const toWords = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/œ/g, "oe")
    .split(/[^a-z0-9]+/)
    .filter((word) => word && !EMPTY_WORDS.has(word))

/** "supprimer" also finds "supprimez" */
const isSameWord = (typed: string, word: string) =>
  word.startsWith(typed.length > 5 ? typed.slice(0, Math.max(5, typed.length - 2)) : typed.replace(/(?<=..)s$/, ""))

/** The written answers that fit what someone typed, the best one first */
export function searchHelp(text: string): Question[] {
  const typed = toWords(text)
  return ALL.map((item) => {
    const title = toWords(item.question)
    const answer = toWords(item.answer)
    const score = typed.reduce((sum, word) => {
      const fits = (other: string) => isSameWord(word, other)
      return sum + (title.some(fits) ? 3 : answer.some(fits) ? 1 : 0)
    }, 0)
    return { item, score }
  })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, SHOWN)
    .map(({ item }) => item)
}
