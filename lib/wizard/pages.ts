import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { getAvailableSteps, getMainTopic, receivedDividends, WIZARD_STEPS, type PageId, type WizardAnswers } from "@/lib/wizard/answers"
import { isOptional, isRequired, isStepAnswered } from "@/lib/wizard/open-questions"

/** The page between the main and the secondary questions. It asks nothing. */
export const FIRST_RESULT = "firstResult"

export interface WizardPage {
  id: PageId
  /** Main: needed for a first result. Secondary: can lower the tax, and can be passed. */
  group: "main" | "secondary"
  name: string
  /** For the bar at the top, where every name has to fit on one line */
  shortName?: string
  /** What a secondary page is about */
  text: string
  stepIds: string[]
}

const PAGES: Record<PageId, Pick<WizardPage, "group" | "name" | "shortName" | "text">> = {
  place: { group: "main", name: "Déclaration et commune", shortName: "Déclaration", text: "" },
  status: { group: "main", name: "Activité", text: "" },
  household: { group: "main", name: "Ménage", text: "" },
  children: { group: "main", name: "Enfants", text: "" },
  salary: { group: "main", name: "Salaire", text: "" },
  activity: { group: "main", name: "Revenus d'indépendant", text: "" },
  otherIncome: { group: "secondary", name: "Autres revenus", text: "Dividendes, pension, chômage, mutuelle" },
  expenses: { group: "secondary", name: "Dépenses", text: "Garde d'enfants, épargne pension, dons" },
  home: { group: "secondary", name: "Logement", text: "Votre prêt et son assurance" },
  property: { group: "secondary", name: "Autre bien", text: "Seconde résidence, terrain, location" },
}

/** The screens for these answers. A pension or a benefit as the main income is among the main questions. */
export function getPages(answers: WizardAnswers): WizardPage[] {
  const pages: WizardPage[] = []
  for (const { id, page } of getAvailableSteps(answers)) {
    const last = pages.at(-1)
    if (last?.id === page) last.stepIds.push(id)
    else pages.push({ id: page, ...PAGES[page], stepIds: [id] })
  }
  const topic = getMainTopic(answers)
  return pages.map((page) => {
    // Next to a salary, the bar says which income this is
    if (page.id === "activity") return { ...page, shortName: pages.some(({ id }) => id === "salary") ? "Indépendant" : "Revenus" }
    if (!topic) return page
    if (page.id === "otherIncome") return { ...page, group: "main", name: topic === "pension" ? "Pension" : "Allocations" }
    return page.id === "salary" ? { ...page, name: "Impôt retenu" } : page
  })
}

/** The screen with this question. When the question no longer applies: the one that decides about it. */
export function getPageOf(stepId: string, answers: WizardAnswers): WizardPage {
  const pages = getPages(answers)
  const pageId = WIZARD_STEPS.find((step) => step.id === stepId)?.page
  return (
    pages.find((page) => page.id === pageId) ??
    pages.find((page) => pageId === "salary" && page.id === "activity") ??
    pages[0]
  )
}

const isImported = (page: WizardPage, { importedSteps }: WizardAnswers) =>
  page.stepIds.every((id) => importedSteps.includes(id))

/**
 * The question to open next, or the first result between the two groups. Null: nothing is left.
 *
 * After an import, the pages it answered are skipped. Someone who opens such a page wants to change something, and
 * the next answers can depend on it: from there, every page follows.
 */
export function getNextStepId(currentStepId: string, answers: WizardAnswers, hasFirstResult: boolean): string | null {
  const pages = getPages(answers)
  const secondary = pages.filter((page) => page.group === "secondary")
  const isOpen = (page: WizardPage) => !isImported(page, answers)
  if (currentStepId === FIRST_RESULT) return secondary.find(isOpen)?.stepIds[0] ?? null
  const current = getPageOf(currentStepId, answers)
  const following = pages.slice(pages.findIndex(({ id }) => id === current.id) + 1)
  const next = isOpen(current) ? following.find(isOpen) : following[0]
  const isLeavingMain = current.group === "main" && next?.group === "secondary"
  if (isLeavingMain && hasFirstResult && mapWizardAnswers(answers).status === "ready") return FIRST_RESULT
  return next?.stepIds[0] ?? null
}

export function getPreviousStepId(currentStepId: string, answers: WizardAnswers, hasFirstResult: boolean): string | null {
  const pages = getPages(answers)
  if (currentStepId === FIRST_RESULT) return pages.findLast((page) => page.group === "main")!.stepIds[0]
  const current = getPageOf(currentStepId, answers)
  const previous = pages[pages.findIndex(({ id }) => id === current.id) - 1]
  const isFirstSecondary = current.group === "secondary" && previous?.group === "main"
  if (isFirstSecondary && hasFirstResult && mapWizardAnswers(answers).status === "ready") return FIRST_RESULT
  return previous?.stepIds[0] ?? null
}

/**
 * The answers when someone goes on from a page with cards to choose from: what they did not choose does not apply.
 * Not for a page that is passed, because the result page offers those questions again.
 */
export function declineTheRest(page: WizardPage, answers: WizardAnswers): Partial<WizardAnswers> {
  const isOpen = (id: string) => page.stepIds.includes(id) && !isStepAnswered(id, answers)
  return {
    ...(page.id === "otherIncome" && receivedDividends(answers) === null && { hasDividends: "Non" }),
    ...(isOpen("childcare") && { childcare: "Non" }),
    ...(isOpen("services") && { serviceVouchers: "Non" }),
    ...(isOpen("pension") && { pensionSaving: "Non" }),
  }
}

/** The questions of a page that someone answered when they leave it. Passing a page answers nothing. */
export function getAnsweredSteps(page: WizardPage, answers: WizardAnswers): string[] {
  const answered = page.stepIds.filter((id) => isStepAnswered(id, answers))
  return answered.length === page.stepIds.length ? answered : answered.filter((id) => !isOptional(id))
}

/**
 * How many screens still come before the first result. The one that is open counts once it is answered.
 *
 * An optional question on the way there counts too, because "Suivant" passes it. After an import it does not.
 */
export function countBeforeResult(answers: WizardAnswers, completedStepIds: string[], currentStepId: string): number {
  const open = currentStepId === FIRST_RESULT ? [] : getPageOf(currentStepId, answers).stepIds
  const isDone = (id: string) =>
    isStepAnswered(id, answers) && (completedStepIds.includes(id) || open.includes(id))
  const main = getPages(answers).filter(({ group }) => group === "main")
  const count = (isAsked: (id: string) => boolean) =>
    main.filter(({ stepIds }) => stepIds.some((id) => isAsked(id) && !isDone(id))).length

  const required = count((id) => isRequired(id, answers))
  if (answers.earlierAnswers) {
    const { stepIds: unchecked } = answers.earlierAnswers
    const isLeft = ({ stepIds }: WizardPage) => stepIds.some((id) => unchecked.includes(id) && !open.includes(id))
    const isMissing = ({ stepIds }: WizardPage) => stepIds.some((id) => isRequired(id, answers) && !isDone(id))
    return getPages(answers).filter((page) => isLeft(page) || (page.group === "main" && isMissing(page))).length
  }
  if (required === 0 || answers.importedSteps.length > 0) return required
  return count((id) => isRequired(id, answers) || isOptional(id))
}
