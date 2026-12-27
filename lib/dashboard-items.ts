import { getIncompleteItems, type IncompleteItem } from "@/lib/optimisations"
import { firstPerson } from "@/lib/wizard/people"
import { hasActivity, hasChildren, isCouple, withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"
import { CERTIFICATE_IDS } from "@/lib/wizard/certificate"
import type { PersonFieldId } from "@/lib/wizard/person-fields"

/**
 * Where the amount of a paper comes from: nowhere yet, typed, a certificate or a tax return that Magifin read.
 * "filled" when a question holds several papers and Magifin does not know which one was in the tax return.
 */
export type DocumentState = "missing" | "typed" | "certificate" | "return" | "filled"

export interface NeededDocument {
  id: string
  name: string
  category: string
  /** Income to declare, or an expense that lowers the tax */
  group: "income" | "advantage"
  /** Magifin can take the amounts from the PDF */
  isReadable?: boolean
  /** True when the amount of this document is already in the answers */
  filledIn: boolean
  state: DocumentState
  /** Copies in the user's documents */
  fileIds: string[]
  /** What a copy is linked to. Missing for a paper that Magifin can't read yet. */
  copyKey?: PersonFieldId
  stepId: string
}

/** The certificates this person needs, from their own answers */
export function getNeededDocuments(saved: WizardAnswers): NeededDocument[] {
  const answers = withDefaultAnswers(saved)
  const people = isCouple(answers) ? [firstPerson(answers), answers.partner] : [firstPerson(answers)]
  const has = (...ids: PersonFieldId[]) => people.some((p) => ids.some((id) => (p[id] ?? 0) > 0))
  const loan = answers.housingStatus === "ProprietaireAvecPret"
  const active = hasActivity(answers)
  // Someone who is only paid by their own company has no accounts of their own
  const hasAccounts = active && (has("businessProfit", "professionIncome") || !has("directorPay", "helperPaid"))

  const documents: (Omit<NeededDocument, "state" | "fileIds" | "copyKey"> | false)[] = [
    (answers.status === "Salarie" || (answers.alsoSalary === "Oui" && has("salary"))) && {
      id: "salary",
      group: "income",
      isReadable: true,
      name: "Fiche de salaire 281.10",
      category: "Salaire",
      filledIn: has("salary") && has("taxWithheld"),
      stepId: "revenu",
    },
    (answers.status === "Retraite" || has("pension")) && {
      id: "pension",
      group: "income",
      isReadable: true,
      name: "Fiche de pension 281.11",
      category: "Pension",
      filledIn: has("pension"),
      stepId: "otherIncome",
    },
    has("unemployment") && {
      id: "unemployment",
      group: "income",
      isReadable: true,
      name: "Fiche de chômage 281.13",
      category: "Allocations",
      filledIn: true,
      stepId: "otherIncome",
    },
    has("sickness") && {
      id: "sickness",
      group: "income",
      isReadable: true,
      name: "Fiche de la mutuelle 281.12",
      category: "Allocations",
      filledIn: true,
      stepId: "otherIncome",
    },
    has("otherReplacement") && {
      id: "otherReplacement",
      group: "income",
      isReadable: true,
      name: "Fiche d'indemnités 281.14, 281.17 ou 281.18",
      category: "Allocations",
      filledIn: true,
      stepId: "otherIncome",
    },
    active &&
      has("directorPay") && {
        id: "director",
        group: "income",
        isReadable: true,
        name: "Fiche de dirigeant 281.20",
        category: "Rémunération de votre société",
        filledIn: true,
        stepId: "activity",
      },
    hasAccounts && {
      id: "accounts",
      group: "income",
      name: "Comptes de l'année : recettes et dépenses",
      category: "Activité d'indépendant",
      filledIn: has("businessProfit", "professionIncome"),
      stepId: "activity",
    },
    hasAccounts && {
      id: "contributions",
      group: "advantage",
      name: "Attestation de votre caisse d'assurances sociales",
      category: "Cotisations sociales d'indépendant",
      filledIn: has("businessContributions", "professionContributions"),
      stepId: "activity",
    },
    active &&
      has("advancePayment1", "advancePayment2", "advancePayment3", "advancePayment4") && {
        id: "advancePayments",
        group: "advantage",
        name: "Extrait de compte des versements anticipés",
        category: "Versements anticipés",
        filledIn: true,
        stepId: "activity",
      },
    hasChildren(answers) &&
      answers.childcare === "Oui" && {
        id: "childcare",
        group: "advantage",
        name: "Attestation garde d'enfants 281.86",
        category: "Frais de garde",
        filledIn: answers.childcareCost > 0 && answers.childcareDays > 0,
        stepId: "childcare",
      },
    answers.serviceVouchers === "Oui" && {
      id: "vouchers",
      group: "advantage",
      name: "Attestation titres-services 281.81",
      category: "Titres-services",
      filledIn: has("serviceVouchers"),
      stepId: "services",
    },
    answers.pensionSaving === "Oui" && {
      id: "pensionSavings",
      group: "advantage",
      isReadable: true,
      name: "Attestation épargne pension 281.60",
      category: "Épargne pension",
      filledIn: has("pensionSavings"),
      stepId: "pension",
    },
    loan &&
      answers.hasMortgagePayments === "Oui" && {
        id: "mortgage",
        group: "advantage",
        name: "Attestation de votre prêt 281.61",
        category: "Crédit hypothécaire",
        filledIn: (answers.mortgageInterest ?? 0) + (answers.mortgageCapital ?? 0) > 0,
        stepId: "mortgage",
      },
    loan &&
      answers.mortgageInsuranceYesNo === "Oui" && {
        id: "loanInsurance",
        group: "advantage",
        name: "Attestation assurance solde restant dû 281.62",
        category: "Assurance",
        filledIn: (answers.mortgageInsuranceAnnualPremium ?? 0) > 0,
        stepId: "mortgageInsurance",
      },
    answers.hasDividends === "Oui" && {
      id: "dividends",
      group: "advantage",
      name: "Relevé de dividendes de votre banque",
      category: "Dividendes",
      filledIn: has("dividendTaxWithheld"),
      stepId: "otherIncome",
    },
    has("longTermSavings") && {
      id: "longTermSavings",
      group: "advantage",
      name: "Attestation d'assurance-vie",
      category: "Épargne à long terme",
      filledIn: true,
      stepId: "expenses",
    },
    has("aleCheques") && {
      id: "aleCheques",
      group: "advantage",
      name: "Attestation chèques ALE 281.80",
      category: "Chèques ALE",
      filledIn: true,
      stepId: "expenses",
    },
    answers.donations > 0 && {
      id: "donations",
      group: "advantage",
      name: "Attestations de dons",
      category: "Dons",
      filledIn: true,
      stepId: "expenses",
    },
    has("roofInsulation") && {
      id: "roof",
      group: "advantage",
      name: "Facture et attestation de l'entrepreneur",
      category: "Isolation du toit",
      filledIn: true,
      stepId: "expenses",
    },
  ]
  const needed = documents.filter((document) => document !== false)
  const certificateId = (id: string) => CERTIFICATE_IDS.find((key) => key === (id === "director" ? "directorPay" : id))
  const stateOf = ({ id, filledIn, stepId }: (typeof needed)[number]): DocumentState => {
    if (!filledIn) return "missing"
    if (answers.readCertificates.some((read) => read === certificateId(id))) return "certificate"
    if (!answers.documentSteps.includes(stepId)) return "typed"
    return needed.filter((other) => other.stepId === stepId && other.filledIn).length > 1 ? "filled" : "return"
  }
  return needed.map((document) => {
    const copyKey = certificateId(document.id)
    return {
      ...document,
      state: stateOf(document),
      copyKey,
      fileIds: (copyKey && answers.keptDocuments[copyKey]) ?? [],
    }
  })
}

export interface Proof {
  id: string
  name: string
  text: string
}

/** What the tax office can ask for, apart from the certificates. Source: the official explanations of the return. */
export function getProofs(saved: WizardAnswers): Proof[] {
  const answers = withDefaultAnswers(saved)
  const people = isCouple(answers) ? [firstPerson(answers), answers.partner] : [firstPerson(answers)]
  const has = (...ids: PersonFieldId[]) => people.some((p) => ids.some((id) => (p[id] ?? 0) > 0))
  const loan = answers.housingStatus === "ProprietaireAvecPret" && answers.hasMortgagePayments === "Oui"

  const proofs: (Proof | false)[] = [
    has("actualWorkExpenses", "businessExpenses", "professionExpenses", "directorExpenses", "helperExpenses") && {
      id: "expenses",
      name: "Frais professionnels réels",
      text: "Factures, tickets, preuves de paiement et le détail de votre calcul.",
    },
    has("commutingPublicTransport", "commutingOther") && {
      id: "commuting",
      name: "Trajets domicile-travail",
      text: "Abonnements ou tickets, et une note sur vos moyens de transport.",
    },
    loan && {
      id: "loan",
      name: "Prêt hypothécaire",
      text: "Contrat de prêt et attestation de base de la banque.",
    },
    has("alimonyPaid") && {
      id: "alimony",
      name: "Pension alimentaire payée",
      text: "Jugement ou convention, et preuves de paiement.",
    },
    has("roofInsulation") && {
      id: "roof",
      name: "Isolation du toit",
      text: "Preuve de paiement, et preuve que le logement est habité depuis au moins 5 ans.",
    },
    has("listedBuilding") && {
      id: "listed",
      name: "Bien classé",
      text: "Arrêté de classement, factures, preuves de paiement et attestation de l'autorité compétente.",
    },
    has("socialRentalWorks") && {
      id: "socialRental",
      name: "Rénovation via une agence immobilière sociale",
      text: "Factures, preuves de paiement et mandat ou bail de 9 ans avec l'agence.",
    },
    has("employerShares", "startupShares", "smallStartupShares", "growthShares") && {
      id: "shares",
      name: "Actions donnant droit à une réduction",
      text: "Attestation de la société ou de la plateforme, et preuve de paiement.",
    },
    has("businessLoanRecent", "businessLoanOlder", "businessLoanLost") && {
      id: "businessLoan",
      name: "Prêt Coup de pouce",
      text: "Enregistrement du prêt, extraits de compte et attestation annuelle de l'emprunteur.",
    },
    people.some((p) => p.severeDisability) || answers.childrenDisabled + answers.sharedChildrenDisabled > 0
      ? { id: "disability", name: "Handicap reconnu", text: "L'attestation qui reconnaît le handicap." }
      : false,
    has("dividendTaxWithheld", "capitalGains", "capitalGainsTaxWithheld") && {
      id: "investments",
      name: "Placements",
      text: "Relevés de votre banque ou de votre plateforme, avec l'impôt retenu.",
    },
  ]
  return proofs.filter((proof) => proof !== false)
}

export interface ChecklistItem {
  label: string
  done: boolean
  /** Question that finishes this item */
  stepId?: string
}

/** What is done and what is still open for this declaration */
export function getChecklist(saved: WizardAnswers): { items: ChecklistItem[]; open: IncompleteItem[] } {
  const open = getIncompleteItems(saved)
  const incomplete = new Set(open.map((item) => item.stepId))
  const documents = getNeededDocuments(saved)
  return {
    open,
    items: [
      { label: "Répondre au questionnaire fiscal", done: true },
      ...documents
        .filter((d) => !incomplete.has(d.stepId))
        .map((d) => ({
          label: `Indiquer les montants : ${d.category.toLowerCase()}`,
          done: d.filledIn,
          stepId: d.stepId,
        })),
      ...open.map((item) => ({ label: item.label, done: false, stepId: item.stepId })),
    ],
  }
}
