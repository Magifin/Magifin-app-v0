import { countLines, isDeclarationSent, type FilingProgress } from "@/lib/filing-progress"
import type { WizardMapping } from "@/lib/fiscal/belgium/household/from-wizard"
import type { TaxReport } from "@/lib/fiscal/belgium/report-types"
import { MYMINFIN_URL } from "@/lib/myminfin"
import { PRICES, buildOffersUrl } from "@/lib/offers"
import { getIncompleteItems } from "@/lib/optimisations"
import { buildFolderUrl, buildResumeUrl } from "@/lib/resume-url"
import type { WizardAnswers } from "@/lib/wizard/answers"

export interface NextStep {
  /** Which of the four steps this declaration is at, from 0 */
  position: number
  /** Why this is the thing to do now */
  text: string
  label: string
  href: string
  /** What each of the four steps says below its name */
  statuses: string[]
  /** The last step can be ticked: only this person knows that the declaration was sent */
  canBeSent?: boolean
}

export const DECLARATION_STEPS = [
  "Répondre aux questions",
  "Vérifier mes réponses",
  "Finaliser ma déclaration",
  "Envoyer dans MyMinfin",
]

interface Declaration {
  id: string
  taxYear: number
  answers: WizardAnswers
  mapping: WizardMapping | null
  report: TaxReport | null
  progress: FilingProgress
}

const LATER = "Ensuite"
const LAST = "Par vous, à la fin"

/** The one thing to do now for a saved declaration. Null while its tax is being calculated. */
export function getNextStep({ id, taxYear, answers, mapping, report, progress }: Declaration): NextStep | null {
  const results = { label: "Voir mes résultats", href: buildFolderUrl(id) }
  if (mapping && mapping.status !== "ready") {
    const isIncomplete = mapping.status === "incomplete"
    return {
      position: 0,
      text: mapping.message,
      label: isIncomplete ? "Compléter mes réponses" : "Modifier mes réponses",
      href: buildResumeUrl(isIncomplete ? mapping.stepId : undefined, id),
      statuses: ["À compléter", LATER, LATER, LAST],
    }
  }
  if (!report) return null

  const { guide } = report
  const isUnavailable = guide.status === "unavailable"
  const { total, done } = countLines(guide, progress)
  const copying = isUnavailable
    ? `Pas encore disponible pour ${taxYear}`
    : guide.status === "locked"
      ? "Avec la déclaration débloquée"
      : `${done} sur ${total} ${total > 1 ? "lignes recopiées" : "ligne recopiée"}`

  const [missing, ...others] = getIncompleteItems(answers)
  if (missing) {
    const count = others.length + 1
    return {
      position: 0,
      text: `Il manque ${count} ${count > 1 ? "informations" : "information"} pour un résultat juste.`,
      label: "Compléter mes réponses",
      href: buildResumeUrl(missing.stepId, id),
      statuses: [`${count} à compléter`, LATER, copying, LAST],
    }
  }
  if (!progress.isChecked) {
    return {
      position: 1,
      text: "Tout est rempli. Relisez vos réponses avant de déclarer.",
      label: "Vérifier mes réponses",
      href: buildFolderUrl(id, "remplir"),
      statuses: ["Terminé", "À faire maintenant", copying, LAST],
    }
  }
  if (isDeclarationSent(progress)) {
    return {
      position: DECLARATION_STEPS.length,
      text: "Votre déclaration est envoyée. Gardez vos documents, au cas où l'administration les demande.",
      ...results,
      statuses: ["Terminé", "Terminé", "Terminé", "Envoyée"],
      canBeSent: true,
    }
  }
  const before = ["Terminé", "Terminé", copying]
  if (isUnavailable) {
    return {
      position: 2,
      text: `Vos réponses sont prêtes. La liste des lignes à recopier n'existe pas encore pour la déclaration ${taxYear}.`,
      ...results,
      statuses: [...before, LAST],
      canBeSent: true,
    }
  }
  if (guide.status === "locked") {
    return {
      position: 2,
      text: `Vos réponses sont prêtes, avec ${total} ${total > 1 ? "lignes" : "ligne"} à recopier dans MyMinfin.`,
      label: `Débloquer pour ${PRICES.declaration}\u00A0€`,
      href: buildOffersUrl({ simulationId: id, tab: "remplir", taxYear, offer: "declaration" }),
      statuses: [...before, LAST],
    }
  }
  const left = total - done
  if (left > 0) {
    return {
      position: 2,
      text: `Il reste ${left} ${left > 1 ? "lignes" : "ligne"} à recopier dans MyMinfin.`,
      label: "Finaliser ma déclaration",
      href: buildFolderUrl(id, "remplir"),
      statuses: [...before, LAST],
      canBeSent: true,
    }
  }
  return {
    position: 3,
    text: "Tout est recopié. Il vous reste à signer et envoyer dans MyMinfin.",
    label: "Ouvrir MyMinfin",
    href: MYMINFIN_URL,
    statuses: [...before, "À faire maintenant"],
    canBeSent: true,
  }
}
