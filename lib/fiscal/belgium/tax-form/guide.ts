import { FOREIGN_ACCOUNTS } from "@/lib/filing-progress"
import { FILING_GUIDE_YEARS } from "@/lib/fiscal/tax-year"
import type { WizardAnswers } from "@/lib/wizard/answers"
import { hasLegalPartner, isCouple } from "@/lib/wizard/answers"
import { computeHouseholdTax, taxableForeignDividends } from "../household/compute"
import { loanPremium } from "../household/from-wizard"
import type { RuleBook } from "../household/rule-book"
import type { HouseholdInput, PersonInput } from "../household/types"
import type { FilingGuide, GuideSection, ManualPart } from "../report-types"
import { checkDigits } from "./read-codes"

/*
 * Where each amount goes on the tax form: part, page, "cadre", section and code.
 * Server only: this is what people pay for. Checked against the official preparation documents
 * (parts 1 and 2) for Wallonia, filed in 2026. Another year needs its own check first.
 */

/** Code, section, and how the form calls it */
type Place = [code: number, rubric: string, label: string]
interface Frame {
  part: number
  page: number
  frame: string
  title: string
  places: Place[]
}

const FORM: Frame[] = [
  {
    part: 1,
    page: 2,
    frame: "II",
    title: "Renseignements d'ordre personnel",
    places: [
      [1001, "A, 1", "Célibataire, divorcé ou séparé de corps"],
      [1002, "A, 1", "Mariés ou cohabitants légaux"],
      [1003, "A, 1", "Mariage ou cohabitation légale dans l'année"],
      [1028, "A, 4", "Handicap grave"],
      [1101, "A, 5", "Une autre personne fait partie du ménage"],
    ],
  },
  {
    part: 1,
    page: 3,
    frame: "II",
    title: "Charges de famille",
    places: [
      [1030, "B, 1, a", "Enfants à charge"],
      [1031, "B, 1, b", "Dont enfants avec un handicap grave"],
      [1038, "B, 1, c", "Dont enfants de moins de 3 ans, sans frais de garde"],
      [1034, "B, 2, a", "Enfants en garde partagée"],
      [1035, "B, 2, b", "Dont enfants avec un handicap grave"],
      [1054, "B, 2, c", "Dont enfants de moins de 3 ans, sans frais de garde"],
      [1027, "B, 4", "Parents ou proches de 66 ans ou plus"],
      [1032, "B, 5, a", "Autres personnes à charge"],
    ],
  },
  {
    part: 1,
    page: 3,
    frame: "III",
    title: "Revenus de biens immobiliers",
    places: [
      [1106, "A, 2", "Bâtiments non loués, ou loués à un particulier : revenu cadastral"],
      [1109, "A, 5, a", "Bâtiments loués à une entreprise : revenu cadastral"],
      [1110, "A, 5, a", "Bâtiments loués à une entreprise : loyer brut"],
    ],
  },
  {
    part: 1,
    page: 4,
    frame: "IV",
    title: "Traitements et salaires",
    places: [
      [1250, "A, 2", "Salaire imposable"],
      [1251, "A, 3", "Pécule de vacances anticipé"],
      [1252, "A, 4", "Arriérés"],
      [1308, "A, 5", "Indemnités de licenciement"],
      [1254, "A, 7, a", "Trajets domicile-travail remboursés : total"],
      [1255, "A, 7, b", "Trajets domicile-travail remboursés : exonération"],
      [1242, "A, 8, a", "Bonus lié aux résultats"],
      [1262, "A, 11", "Flexi-job"],
      [1263, "A, 14", "Travail occasionnel dans l'horeca"],
      [1273, "A, 15, a", "Sportif de moins de 23 ans"],
      [1277, "A, 16, a", "Sportif de 23 ans ou plus, arbitre ou entraîneur"],
      [1258, "A, 19", "Frais professionnels réels"],
    ],
  },
  {
    part: 1,
    page: 5,
    frame: "IV",
    title: "Allocations et indemnités",
    places: [
      [1260, "B, 1, a", "Allocations de chômage"],
      [1266, "C, 1", "Indemnités de maladie ou d'invalidité"],
      [1271, "D, 5", "Autres revenus de remplacement"],
    ],
  },
  {
    part: 1,
    page: 6,
    frame: "IV",
    title: "Retenues et bonus à l'emploi",
    places: [
      [1233, "G, 2, a", "Heures supplémentaires à 66,81\u00A0%"],
      [1234, "G, 2, b", "Heures supplémentaires à 57,75\u00A0%"],
      [1286, "H, 3", "Précompte professionnel"],
      [1287, "I", "Cotisation spéciale de sécurité sociale retenue"],
      [1290, "J", "Personnel du secteur public sans contrat de travail"],
      [1284, "K, 1", "Bonus à l'emploi, crédit de 33,14\u00A0%"],
      [1360, "K, 2", "Bonus à l'emploi, crédit de 52,54\u00A0%"],
    ],
  },
  {
    part: 1,
    page: 7,
    frame: "V",
    title: "Pensions",
    places: [
      [1228, "A, 1, a", "Pension légale"],
      [1225, "B, 2", "Précompte professionnel retenu sur la pension"],
    ],
  },
  {
    part: 1,
    page: 7,
    frame: "VI",
    title: "Rentes alimentaires perçues",
    places: [[1192, "1", "Pension alimentaire reçue"]],
  },
  {
    part: 1,
    page: 8,
    frame: "VII",
    title: "Revenus des capitaux et biens mobiliers",
    places: [
      [1437, "A, 1, c", "Précompte retenu sur les dividendes exonérés"],
      [1444, "A, 2, c", "Intérêts et dividendes sans précompte, à 30\u00A0%"],
      [1445, "A, 2, c", "Intérêts sans précompte, à 15\u00A0%"],
    ],
  },
  {
    part: 1,
    page: 8,
    frame: "VIII",
    title: "Pertes antérieures et dépenses déductibles",
    places: [
      [1349, "1, b", "Pertes professionnelles des années précédentes"],
      [1390, "2, a", "Pension alimentaire payée"],
    ],
  },
  {
    part: 1,
    page: 9,
    frame: "IX",
    title: "Emprunt pour votre habitation propre",
    places: [
      [3324, "I, 1, a", "Chèque-habitat : intérêts et capital"],
      [3325, "I, 1, b", "Chèque-habitat : assurance du prêt"],
      [3322, "I, 1", "Habitation toujours unique au 31 décembre"],
      [3360, "I, 2, a, 1", "Bonus-logement, prêt de 2015 : intérêts et capital"],
      [3361, "I, 2, a, 2", "Bonus-logement, prêt de 2015 : assurance du prêt"],
      [3341, "I, 2, a", "Prêt conclu à partir de 2016"],
      [3370, "I, 2, b, 1", "Bonus-logement, prêt de 2005 à 2014 : intérêts et capital"],
      [3371, "I, 2, b, 2", "Bonus-logement, prêt de 2005 à 2014 : assurance du prêt"],
      [3100, "I, 3, a, 1", "Revenu cadastral de votre habitation, non indexé"],
    ],
  },
  {
    part: 1,
    page: 10,
    frame: "IX",
    title: "Emprunts et assurances-vie, suite",
    places: [
      [3146, "I, 3, c, 1, b", "Intérêts d'un prêt d'avant 2005"],
      [3355, "I, 4, a, 1, b", "Capital remboursé d'un prêt d'avant 2005"],
      [3351, "I, 5, a, 2, a", "Assurance d'un prêt d'avant 2005"],
      [1358, "II, 1", "Capital remboursé pour une autre habitation"],
      [1353, "II, 2", "Primes d'assurance-vie, épargne à long terme"],
    ],
  },
  {
    part: 1,
    page: 11,
    frame: "X",
    title: "Dépenses donnant droit à une réduction d'impôt",
    places: [
      [3385, "I, A", "Entretien ou restauration d'un bien classé"],
      [3365, "I, B", "Chèques ALE"],
      [3366, "I, C", "Nombre de titres-services"],
      [3317, "I, D", "Isolation du toit"],
      [3395, "I, E", "Rénovation via une agence immobilière sociale"],
      [1394, "II, A", "Dons"],
      [1384, "II, B", "Frais de garde d'enfants"],
      [1361, "II, D", "Épargne pension"],
      [1362, "II, E, 1", "Actions de votre employeur"],
      [1318, "II, F, 1", "Actions d'une start-up, réduction de 30\u00A0%"],
      [1320, "II, F, 2", "Actions d'une start-up, réduction de 45\u00A0%"],
      [1334, "II, G, 1", "Actions d'une société en croissance"],
    ],
  },
  {
    part: 1,
    page: 12,
    frame: "XI",
    title: "Prêts Coup de pouce",
    places: [[3389, "2", "Prêt définitivement perdu"]],
  },
  {
    part: 1,
    page: 12,
    frame: "XII",
    title: "Versements anticipés",
    places: [[1570, "Total", "Total de vos versements anticipés"]],
  },
  {
    part: 2,
    page: 17,
    frame: "XVI",
    title: "Rémunérations des dirigeants d'entreprise",
    places: [
      [1400, "1, c", "Rémunération imposable"],
      [1405, "10", "Cotisations sociales personnelles"],
      [1406, "11", "Frais professionnels réels"],
      [1407, "12, c", "Précompte professionnel"],
      [1409, "14", "Cotisation spéciale de sécurité sociale retenue"],
      [1411, "15, a, 3", "Dont rémunération d'une activité complémentaire"],
    ],
  },
  {
    part: 2,
    page: 18,
    frame: "XVII",
    title: "Bénéfices : commerçants, artisans, agriculteurs",
    places: [
      [1600, "1", "Bénéfice brut"],
      [1603, "4, a", "Plus-values à 16,5\u00A0%"],
      [1607, "6, a", "Indemnités et primes à 12,5\u00A0%"],
      [1618, "6, c", "Plus-values et indemnités à 33\u00A0%"],
      [1632, "7", "Cotisations sociales"],
      [1611, "8, b", "Rémunération du conjoint aidant"],
      [1606, "8, c", "Autres frais professionnels"],
      [1614, "13", "Déduction pour investissement"],
      [1617, "15", "Dont revenus d'une activité complémentaire"],
    ],
  },
  {
    part: 2,
    page: 19,
    frame: "XVIII",
    title: "Profits : professions libérales",
    places: [
      [1650, "1", "Recettes"],
      [1653, "6, a", "Plus-values à 16,5\u00A0%"],
      [1667, "8, b", "Plus-values et indemnités à 33\u00A0%"],
      [1656, "9", "Cotisations sociales"],
      [1669, "10, b", "Rémunération du conjoint aidant"],
      [1657, "10, c", "Autres frais professionnels"],
      [1662, "12", "Déduction pour investissement"],
      [1668, "14", "Dont revenus d'une activité complémentaire"],
    ],
  },
  {
    part: 2,
    page: 20,
    frame: "XIX",
    title: "Éléments imputables",
    places: [[1759, "4", "Crédit d'impôt pour l'accroissement des fonds propres"]],
  },
  {
    part: 2,
    page: 20,
    frame: "XX",
    title: "Rémunération du conjoint aidant",
    places: [
      [1450, "1", "Rémunération reçue"],
      [1451, "2", "Cotisations sociales"],
      [1452, "3", "Autres frais professionnels"],
      [1453, "4", "Dont activité complémentaire"],
    ],
  },
  {
    part: 2,
    page: 21,
    frame: "XXI",
    title: "Activité indépendante antérieure",
    places: [[1686, "1, a", "Plus-values à 10\u00A0%"]],
  },
]

/** The form has one column for these, also for a couple */
const ONE_COLUMN = new Set([1001, 1002, 1003, 1101, 1030, 1031, 1038, 1034, 1035, 1054, 1027, 1032, 3146, 3317, 3395, 1394, 1384])

const COPY_CERTIFICATE = "Reprenez le montant de l'attestation 281.61 de votre banque."
const NOTES: Record<number, string> = {
  1001: "Veuf ou veuve\u00A0? Cochez plutôt 1010-57.",
  1034: "Si les enfants sont fiscalement à charge de l'autre parent, utilisez plutôt 1036-31.",
  1035: "Si les enfants sont fiscalement à charge de l'autre parent, utilisez plutôt 1037-30.",
  1054: "Si les enfants sont fiscalement à charge de l'autre parent, utilisez plutôt 1058-09.",
  1228: "Pension de survie ou complémentaire\u00A0? Reprenez le code imprimé sur votre fiche 281.11.",
  1271: "Reprenez le code imprimé sur votre fiche s'il est différent.",
  1445: "Intérêts d'un compte d'épargne réglementé\u00A0? Utilisez plutôt 1151-13, ou 2151-80 à droite.",
  3322: "Seulement si c'est toujours votre seule habitation.",
  3324: COPY_CERTIFICATE,
  3355: COPY_CERTIFICATE,
  3360: COPY_CERTIFICATE,
  3370: COPY_CERTIFICATE,
  1358: COPY_CERTIFICATE,
  1394: "Le total des attestations d'au moins 40\u00A0€.",
  1390: "Ajoutez le nom et l'adresse de la personne qui la reçoit.",
}

const printed = (code: number) => `${code}-${String(checkDigits(code)).padStart(2, "0")}`

/** "45.000,00" */
function amount(value: number): string {
  const [whole, cents] = (Math.round(value * 100) / 100).toFixed(2).split(".")
  return `${whole.replace(/\B(?=(\d{3})+$)/g, ".")},${cents}`
}

type Values = Map<number, string>
const put = (values: Values, code: number, value: number | undefined) => {
  if (value && value >= 0.005) values.set(code, amount(value))
}
const putCount = (values: Values, code: number, value: number | undefined) => {
  if (value) values.set(code, String(Math.floor(value)))
}

const EXPENSES = [
  ["actualWorkExpenses", 1258],
  ["businessExpenses", 1606],
  ["professionExpenses", 1657],
  ["directorExpenses", 1406],
  ["helperExpenses", 1452],
] as const

function personValues(input: HouseholdInput, index: number, answers: WizardAnswers, rule: RuleBook): Values {
  const p = input.people[index]
  const values: Values = new Map()
  const tax = computeHouseholdTax(input, rule).totalTax
  const taxWith = (change: Partial<PersonInput>) => {
    const people = input.people.map((q, i) => (i === index ? { ...q, ...change } : q))
    return computeHouseholdTax({ ...input, people: people as HouseholdInput["people"] }, rule).totalTax
  }

  put(values, 1106, p.otherCadastralIncome)
  put(values, 1109, p.businessRent?.cadastralIncome)
  put(values, 1110, p.businessRent?.rent)
  if (p.severeDisability) values.set(1028, "☒ Oui")

  put(values, 1250, p.salary)
  put(values, 1251, p.holidayPay)
  put(values, 1252, p.arrears)
  put(values, 1308, p.severancePay)
  put(values, 1242, p.resultBonus)
  put(values, 1262, p.flexiJob)
  put(values, 1263, p.casualWork)
  put(values, 1273, p.youngAthletePay)
  put(values, 1277, p.sportPay)
  put(values, 1260, p.unemployment)
  put(values, 1266, p.sickness)
  put(values, 1271, p.otherReplacement)
  put(values, 1233, p.overtimeBaseA)
  put(values, 1234, p.overtimeBaseB)
  put(values, p.pension && !p.salary ? 1225 : 1286, p.taxWithheld)
  put(values, 1287, p.socialContributionWithheld)
  if (p.publicServant) values.set(1290, "☒ Oui")
  put(values, 1284, p.workBonusA)
  put(values, 1360, p.workBonusB)
  put(values, 1228, p.pension)
  put(values, 1192, p.alimonyReceived)
  // An amount in these boxes replaces the standard amount, so a lower one would cost money
  for (const [field, code] of EXPENSES) {
    if (p[field] && taxWith({ [field]: 0 }) > tax + 0.005) put(values, code, p[field])
  }
  const publicTransport = p.commuting?.publicTransport ?? 0
  const otherCommuting = p.commuting?.other ?? 0
  put(values, 1254, publicTransport + otherCommuting)
  // Not together with actual expenses
  if (!values.has(1258)) put(values, 1255, publicTransport + Math.min(otherCommuting, rule("commuting_exempt_max")))

  put(values, 1437, Math.min(p.dividendTaxWithheld ?? 0, rule("dividend_exempt_max") * rule("dividend_withholding_rate")))
  put(values, 1444, (p.investmentStandard ?? 0) + taxableForeignDividends(p, rule))
  put(values, 1445, p.investmentReduced)
  put(values, 1349, p.previousLosses)
  put(values, 1390, p.alimonyPaid)

  const borrowers = input.people.filter((q) => q.housingCheque || q.housingBonus || q.oldHomeLoan || q.otherHomeLoan)
  const premium = loanPremium(answers) / Math.max(1, borrowers.length)
  if (p.housingCheque) {
    put(values, 3324, p.housingCheque.paid - premium)
    put(values, 3325, premium)
    values.set(3322, "☒ Oui")
  }
  if (p.housingBonus) {
    const isRecent = p.housingBonus.loanYear >= 2015
    put(values, isRecent ? 3360 : 3370, p.housingBonus.paid - premium)
    put(values, isRecent ? 3361 : 3371, premium)
    if (isRecent) values.set(3341, "☒ Non")
  }
  put(values, 3100, p.oldHomeLoan?.cadastralIncome)
  put(values, 3355, p.oldHomeLoan?.capital)
  put(values, 3351, p.oldHomeLoan?.insurance)
  put(values, 1358, (p.otherHomeLoan?.capital ?? 0) + (p.otherLoanCapital ?? 0))
  put(values, 1353, (p.otherHomeLoan?.insurance ?? 0) + (p.longTermSavings ?? 0))

  put(values, 3385, p.listedBuilding)
  put(values, 3365, p.aleCheques)
  putCount(values, 3366, p.serviceVouchers)
  // These two never count together
  const sharesCount = !!p.employerShares && taxWith({ employerShares: 0 }) > tax + 0.005
  if (sharesCount) put(values, 1362, p.employerShares)
  else put(values, 1361, p.pensionSavings)
  put(values, 1318, p.startupShares)
  put(values, 1320, p.smallStartupShares)
  put(values, 1334, p.growthShares)
  put(values, 3389, p.businessLoanLost)
  put(
    values,
    1570,
    (p.advancePayment1 ?? 0) + (p.advancePayment2 ?? 0) + (p.advancePayment3 ?? 0) + (p.advancePayment4 ?? 0),
  )

  put(values, 1400, p.directorPay)
  put(values, 1405, p.directorContributions)
  put(values, 1407, p.directorTaxWithheld)
  put(values, 1409, p.directorContributionWithheld)
  put(values, 1600, p.businessProfit)
  put(values, 1632, p.businessContributions)
  put(values, 1650, p.professionIncome)
  put(values, 1656, p.professionContributions)
  const isProfession = !p.businessProfit && !!p.professionIncome
  put(values, isProfession ? 1653 : 1603, p.gains16)
  put(values, 1607, p.gains12)
  put(values, isProfession ? 1667 : 1618, p.gains33)
  put(values, isProfession ? 1669 : 1611, p.helperPaid)
  put(values, isProfession ? 1662 : 1614, p.investmentDeduction)
  put(values, 1686, p.gains10)
  put(values, 1759, p.ownFundsCredit)
  put(values, 1450, p.helperPay)
  put(values, 1451, p.helperContributions)
  if (p.secondaryActivity) {
    put(values, 1411, p.directorPay)
    put(values, 1617, p.businessProfit)
    put(values, 1668, p.professionIncome)
    put(values, 1453, p.helperPay)
  }
  return values
}

function householdValues(input: HouseholdInput, answers: WizardAnswers, rule: RuleBook): Values {
  const values: Values = new Map()
  const total = (field: "roofInsulation" | "socialRentalWorks") =>
    input.people.reduce((sum, p) => sum + (p[field] ?? 0), 0)
  const hasPartner = hasLegalPartner(answers)
  values.set(hasPartner ? 1002 : 1001, "☒")
  if (hasPartner && answers.marriedThisYear) values.set(1003, "☒")
  const hasDependentChild = (input.children?.count ?? 0) + (input.sharedChildren?.count ?? 0) > 0
  if (input.people.length === 1 && hasDependentChild && !input.otherAdult) values.set(1101, "☒ Non")

  putCount(values, 1030, input.children?.count)
  putCount(values, 1031, input.children?.severeDisability)
  putCount(values, 1038, input.children?.underThree)
  putCount(values, 1034, input.sharedChildren?.count)
  putCount(values, 1035, input.sharedChildren?.severeDisability)
  putCount(values, 1054, input.sharedChildren?.underThree)
  putCount(values, 1027, input.dependants66)
  putCount(values, 1032, input.otherDependants)
  put(values, 3146, input.people.reduce((sum, p) => sum + (p.oldHomeLoan?.interest ?? 0), 0))
  // The official calculator takes these two amounts as the reduction itself, not as the cost of the works
  put(values, 3317, Math.min(total("roofInsulation") * rule("roof_insulation_rate"), rule("roof_insulation_max")))
  put(values, 3395, Math.min(total("socialRentalWorks") * rule("social_rental_rate"), rule("social_rental_max")))
  if ((input.donations ?? 0) >= rule("donation_min")) put(values, 1394, input.donations)
  const { cost = 0, days = 0 } = input.childcare ?? {}
  put(values, 1384, Math.min(cost, days * rule("childcare_day_max")))
  return values
}

/** What the answers do not say, or what the engine does not calculate */
function manualParts(input: HouseholdInput, isApproximate: boolean): ManualPart[] {
  const any = (test: (p: PersonInput) => unknown) => input.people.some(test)
  const parts: (ManualPart | false)[] = [
    isApproximate && {
      id: "approximateSalary",
      text: "Votre salaire vient d'une tranche, pas de votre fiche 281.10. Corrigez-le dans le questionnaire avant de recopier.",
    },
    any((p) => p.foreignSalary?.neighbour || p.foreignSalary?.other || p.unsupportedIncome?.foreignIncome) && {
      id: "foreignIncome",
      text: "Vos revenus de l'étranger : cadre IV, rubrique O, ou le cadre du type de revenu.",
    },
    any((p) => p.unsupportedIncome?.investmentIncome) && {
      id: "investmentIncome",
      text: "Vos autres revenus de placements : partie 1, page 8, cadre VII.",
      part: 1,
      page: 8,
    },
    any((p) => p.unsupportedIncome?.oldHousingLoan) && {
      id: "oldHousingLoan",
      text: "Votre prêt : partie 1, pages 9 et 10, cadre IX.",
      part: 1,
      page: 9,
    },
    any((p) => p.oldHomeLoan || p.otherHomeLoan || p.otherLoanCapital) && {
      id: "loanCertificate",
      text: "Pour ce prêt, l'attestation 281.61 dit quelle partie du capital compte. Comparez-la avec les montants ci-dessus.",
    },
    any((p) => p.housingCheque || p.housingBonus || p.oldHomeLoan || p.longTermSavings) && {
      id: "insuranceContract",
      text: "Si vous avez une assurance liée au prêt ou une assurance-vie, ajoutez le numéro du contrat et le nom de l'assureur dans le cadre IX.",
    },
    any((p) => p.businessLoanRecent || p.businessLoanOlder) && {
      id: "businessLoan",
      text: "Vos prêts Coup de pouce : le solde au 1er janvier et au 31 décembre, partie 1, page 12, cadre XI.",
      part: 1,
      page: 12,
    },
    any((p) => p.starter) && {
      id: "starter",
      text: `La date de début de votre activité : partie 2, page 21, cadre XXII, code ${printed(1552)}.`,
      part: 2,
      page: 21,
    },
    any((p) => p.businessProfit || p.professionIncome || p.directorPay) && {
      id: "business",
      text: "Votre profession et votre numéro d'entreprise : partie 2, page 15, cadre XIV.",
      part: 2,
      page: 15,
    },
    {
      id: FOREIGN_ACCOUNTS,
      text: "Vos comptes et assurances-vie à l'étranger : partie 1, page 12, cadre XIII.",
      part: 1,
      page: 12,
    },
  ]
  return parts.filter((part) => part !== false)
}

/** The lines to copy into the declaration. Null when the form of that year is not checked. */
export function buildFilingGuide(
  answers: WizardAnswers,
  input: HouseholdInput,
  rule: RuleBook,
  isApproximate: boolean,
): FilingGuide | null {
  if (!FILING_GUIDE_YEARS.includes(input.filingYear)) return null
  const household = householdValues(input, answers, rule)
  const [you, partner] = input.people.map((_, index) => personValues(input, index, answers, rule))

  const sections: GuideSection[] = FORM.map(({ places, ...frame }) => ({
    ...frame,
    lines: places.flatMap(([code, rubric, label]) => {
      const isOneColumn = ONE_COLUMN.has(code)
      const left = (isOneColumn ? household : you).get(code) ?? null
      const right = isOneColumn ? null : (partner?.get(code) ?? null)
      if (left === null && right === null) return []
      return [
        {
          leftCode: printed(code),
          rightCode: isOneColumn || !partner ? null : printed(code + 1000),
          rubric,
          label,
          you: left,
          partner: right,
          ...(NOTES[code] && { note: NOTES[code] }),
        },
      ]
    }),
  })).filter((section) => section.lines.length > 0)

  return {
    status: "ready",
    filingYear: input.filingYear,
    isCouple: isCouple(answers),
    sections,
    manual: manualParts(input, isApproximate),
  }
}

/** For the tests: every code of the guide with its page */
export const GUIDE_PLACES = FORM.flatMap(({ part, page, places }) => places.map(([code]) => ({ part, page, code })))
