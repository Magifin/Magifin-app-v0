import { formatAmount } from "@/lib/amount"
import { UNCOVERED_CASES } from "@/lib/coverage"
import type { ForeignRow } from "@/lib/tax-form/extract"
import type { WizardAnswers } from "@/lib/wizard/answers"
import type { HouseholdAmount, ImportedAmount, ImportedAnswers } from "@/lib/wizard/import"
import {
  ACTIVITY_FIELDS,
  EXPENSE_FIELDS,
  OTHER_EXPENSE_FIELDS,
  OTHER_INCOME_GROUPS,
  OTHER_LOAN_INTEREST_UNTIL,
  PENSION_FIELD,
  PROPERTY_FIELDS,
  SALARY_FIELDS,
  VOUCHERS_FIELD,
  type PersonField,
  type PersonFieldId,
} from "@/lib/wizard/person-fields"
import {
  ADVANCE_PAYMENTS_CODE,
  BOX,
  COMMUTING_EXEMPT_CODE,
  HELPER_PAY_CODE,
  HOUSEHOLD_CODES,
  NEIGHBOURS,
  OTHER_HOME_CAPITAL_CODE,
  OTHER_HOME_INTEREST_CODE,
  OWN_CADASTRAL_INCOME_CODE,
  OWN_HOME_LOAN,
  PERSON_CODES,
  SECONDARY_ACTIVITY_CODES,
  UNCOVERED_CODES,
} from "./fields"
import type { TaxFormCodes } from "./read-codes"
import { getAvailableTaxYears } from "@/lib/fiscal/tax-year"
import { loadRuleBook } from "../household/rule-book"

const FIELDS: { stepId: string; fields: PersonField[] }[] = [
  { stepId: "revenu", fields: SALARY_FIELDS },
  {
    stepId: "activity",
    // On the tax form the purchases are already taken off
    fields: ACTIVITY_FIELDS.map((field) =>
      field.id === "businessProfit" ? { ...field, label: "Ventes moins achats de marchandises" } : field,
    ),
  },
  { stepId: "otherIncome", fields: OTHER_INCOME_GROUPS.flatMap((group) => group.fields) },
  { stepId: "services", fields: [{ ...VOUCHERS_FIELD, label: "Titres-services" }] },
  { stepId: "pension", fields: [{ ...PENSION_FIELD, label: "Épargne pension" }] },
  { stepId: "otherProperty", fields: PROPERTY_FIELDS },
  { stepId: "expenses", fields: [...EXPENSE_FIELDS, ...OTHER_EXPENSE_FIELDS] },
]
const PEOPLE = ["you", "partner"] as const
/** The codes of the partner are this much higher */
const PARTNER = 1000
const SALARY = PERSON_CODES.salary![0]
const CONTRIBUTION = PERSON_CODES.socialContributionWithheld![0]
const DEPENDANTS = new Set([
  "children",
  "childrenDisabled",
  "childrenUnderThree",
  "sharedChildren",
  "sharedChildrenDisabled",
  "sharedChildrenUnderThree",
  "dependants66",
  "otherDependants",
])
/** In euros, well above the legal yearly maximum of about 731 euros for a household */
const MAX_SPECIAL_CONTRIBUTION = 1000

const COMMUTING_LABELS = {
  commutingPublicTransport: "Trajets domicile-travail remboursés, transports en commun",
  commutingOther: "Trajets domicile-travail remboursés, voiture, vélo ou autre",
}
const LOAN_YEAR = "Votre déclaration ne la donne pas, et l'avantage en dépend. Pour un prêt refinancé, indiquez l'année du premier."
const LOAN_AMOUNT = "Seule une première partie du prêt donne un avantage. Le montant figure dans votre contrat de prêt."
const cents = (value: number) => Math.round(value * 100) / 100

const EXEMPT_NOTE =
  "Repris de votre déclaration. Ce montant est exonéré\u00A0: il n'augmente pas votre impôt. Votre employeur a remboursé plus\u00A0? Indiquez le total de votre fiche 281.10."

/** Works of which the form holds the reduction */
const WORKS: Record<string, string> = { roofInsulation: "roof_insulation_rate", socialRentalWorks: "social_rental_rate" }

/** Turns the codes of a tax return into answers of the questionnaire. Never guesses: what is not clear stays a question. */
export function toImportedAnswers(
  { filingYear, region, values, unsure }: TaxFormCodes,
  foreign: ForeignRow[] = [],
): ImportedAnswers {
  const choices: Partial<WizardAnswers> = {}
  const facts: ImportedAnswers["facts"] = []
  const amounts: ImportedAnswers["amounts"] = []
  const toCheck: ImportedAnswers["toCheck"] = []
  const used = new Set<number>()

  const isTicked = (code: number) => {
    used.add(code)
    return values.has(code)
  }
  /** Undefined when none of the codes is filled in */
  const total = (codes: number[]) => {
    const filled = codes.filter((code) => values.has(code))
    filled.forEach((code) => used.add(code))
    return filled.length ? filled.reduce((sum, code) => sum + values.get(code)!, 0) : undefined
  }

  if (region) {
    choices.region = region
    facts.push({ label: "Région", value: region, stepId: "region" })
  }

  // Salary that was already taxed abroad is included in the salary on the form
  const foreignSalary = { you: { neighbour: 0, other: 0 }, partner: { neighbour: 0, other: 0 } }
  for (const row of foreign) {
    const person = PEOPLE.find((_, index) => row.code === SALARY + index * PARTNER)
    if (person && row.isExempt) foreignSalary[person][NEIGHBOURS.test(row.country) ? "neighbour" : "other"] += row.amount
  }
  const otherForeign = foreign.filter((row) => !row.isExempt || (row.code !== SALARY && row.code !== SALARY + PARTNER))
  if (otherForeign.length) {
    const countries = [...new Set(otherForeign.map((row) => row.country))].join(", ")
    toCheck.push({
      stepId: "otherIncome",
      message: `Le document contient d'autres revenus de l'étranger (${countries}). Vérifiez comment ils sont repris.`,
    })
  }

  /** The exempt part is all of the public transport, and the rest up to a maximum */
  const splitCommuting = (person: (typeof PEOPLE)[number], index: number) => {
    const exempt = total([COMMUTING_EXEMPT_CODE + index * PARTNER])
    if (!exempt) return
    const max = filingYear && getAvailableTaxYears().includes(filingYear) ? loadRuleBook(filingYear)("commuting_exempt_max") : null
    const publicTransport = max === null ? 0 : cents(exempt - max)
    const paid = amounts.find(({ slot }) => "field" in slot && slot.person === person && slot.field === "commutingOther")
    const line = (field: "commutingPublicTransport" | "commutingOther", value: number) => ({
      label: COMMUTING_LABELS[field],
      value,
      unit: "€" as const,
      slot: { person, field },
      stepId: "otherIncome",
    })
    // Only the exempt part is there: then the employer paid at least that much, and it is not taxed
    if (!paid) {
      if (publicTransport > 0) amounts.push(line("commutingPublicTransport", publicTransport))
      amounts.push({ ...line("commutingOther", publicTransport > 0 ? max! : exempt), note: EXEMPT_NOTE })
      return
    }
    if (publicTransport <= 0) return
    amounts.splice(amounts.indexOf(paid), 1, line("commutingPublicTransport", publicTransport))
    const other = cents(paid.value - publicTransport)
    if (other > 0) amounts.push(line("commutingOther", other))
  }

  const readLoans = () => {
    const both = (codes: number[]) => codes.flatMap((code) => [code, code + PARTNER])
    const add = (household: HouseholdAmount, label: string, value: number | undefined, more: Partial<ImportedAmount> = {}) => {
      if (value) amounts.push({ label, value, unit: "€", slot: { household }, stepId: "mortgage", ...more })
    }
    const ask = (household: HouseholdAmount, label: string, unit: ImportedAmount["unit"], missing: string, fromYear?: number) =>
      amounts.push({ label, value: 0, unit, slot: { household }, stepId: "mortgage", missing, fromYear })

    const cadastralIncome = total(both([OWN_CADASTRAL_INCOME_CODE]))
    if (cadastralIncome !== undefined) choices.ownCadastralIncome = cadastralIncome

    const payments = total(both(OWN_HOME_LOAN.payments))
    const interest = total(both(OWN_HOME_LOAN.interest))
    const capital = total(both(OWN_HOME_LOAN.capital))
    const insurance = total(both(OWN_HOME_LOAN.insurance))
    const isUnclear = total(both(OWN_HOME_LOAN.other)) !== undefined || (payments && (interest || capital))
    const isOwnHome = Boolean(payments || interest || capital || insurance || isUnclear)

    const otherInterest = PEOPLE.map((_, index) => total([OTHER_HOME_INTEREST_CODE + index * PARTNER]))
    const otherCapital = PEOPLE.map((_, index) => total([OTHER_HOME_CAPITAL_CODE + index * PARTNER]))
    const isOtherHome = [...otherInterest, ...otherCapital].some(Boolean)
    if (!isOwnHome && !isOtherHome) return

    choices.housingStatus = "ProprietaireAvecPret"
    choices.hasMortgagePayments = "Oui"
    choices.propertyUse = isOwnHome ? "HabitationPropreUnique" : "Autre"
    facts.push(
      { label: "Logement", value: "Propriétaire, avec un prêt", stepId: "housing" },
      { label: "Bien financé par le prêt", value: isOwnHome ? "Habitation propre" : "Autre bien", stepId: "propertyUse" },
    )
    // Who borrowed, from the column of each person
    const codes = isOwnHome
      ? [...OWN_HOME_LOAN.payments, ...OWN_HOME_LOAN.capital]
      : [OTHER_HOME_CAPITAL_CODE, OTHER_HOME_INTEREST_CODE]
    const [first, second] = [0, PARTNER].map((column) => codes.some((code) => values.has(code + column)))
    if (values.has(BOX.couple) && (first || second)) {
      choices.mortgageBorrowers = first && second ? "both" : first ? "you" : "partner"
    }

    const later = (filingYear ?? 0) + 1
    if (!isOwnHome) {
      const sum = (parts: (number | undefined)[]) => cents(parts.reduce<number>((all, part) => all + (part ?? 0), 0))
      choices.declaredLoanCapital = sum(otherCapital)
      add("mortgageInterest", "Intérêts du prêt de votre autre bien", sum(otherInterest), { untilYear: OTHER_LOAN_INTEREST_UNTIL })
      add("mortgageCapital", "Capital remboursé pour votre autre bien", sum(otherCapital))
      // This return already says which part counts. For another year, Magifin calculates it.
      ask("mortgageYear", "Année du prêt", "année", LOAN_YEAR, later)
      ask("mortgageAmount", "Montant emprunté au départ", "€", LOAN_AMOUNT, later)
      return
    }

    if (isUnclear) {
      ask("mortgageCapital", "Intérêts et capital de votre prêt", "€", "Reprenez les montants de l'attestation 281.61 de votre banque.")
    } else {
      add("mortgageCapital", "Intérêts et capital de votre prêt", payments)
      add("mortgageInterest", "Intérêts de votre prêt", interest)
      add("mortgageCapital", "Capital remboursé de votre prêt", capital)
      if (capital) choices.declaredLoanCapital = capital
    }
    if (insurance) {
      choices.mortgageInsuranceYesNo = "Oui"
      choices.mortgageInsuranceCategory = "solde_restant_du"
      choices.mortgageInsuranceLinkedToLoan = true
      add("mortgageInsuranceAnnualPremium", "Assurance de votre prêt", insurance, { stepId: "mortgageInsurance" })
    }
    const is2015 = !isUnclear && total(both([OWN_HOME_LOAN.payments2015])) === payments && payments !== undefined
    if (is2015) {
      choices.mortgageYear = 2015
      facts.push({ label: "Année du prêt", value: "2015", stepId: "mortgage" })
    } else ask("mortgageYear", "Année du prêt", "année", LOAN_YEAR)

    // A second loan, for a property where the person does not live
    for (const [index, person] of PEOPLE.entries()) {
      const line = (field: "otherLoanInterest" | "otherLoanCapital", label: string, value = 0, untilYear?: number) =>
        value && amounts.push({ label, value, unit: "€", slot: { person, field }, stepId: "otherProperty", untilYear })
      line("otherLoanInterest", "Intérêts du prêt de votre autre bien", otherInterest[index], OTHER_LOAN_INTEREST_UNTIL)
      line("otherLoanCapital", "Capital remboursé pour votre autre bien", otherCapital[index])
    }
  }

  const ruleYear = filingYear && getAvailableTaxYears().includes(filingYear) ? filingYear : null
  // Amounts of each person
  for (const { stepId, fields } of FIELDS) {
    for (const field of fields) {
      for (const [index, person] of PEOPLE.entries()) {
        const { neighbour, other } = foreignSalary[person]
        let value = total((PERSON_CODES[field.id] ?? []).map((code) => code + index * PARTNER))
        if (field.id === "salary" && value !== undefined && neighbour + other > 0) {
          value = Math.max(0, Math.round((value - neighbour - other) * 100) / 100) || undefined
        }
        if (field.id === "foreignSalaryNeighbour") value = neighbour || undefined
        if (field.id === "foreignSalaryOther") value = other || undefined
        // The form has the reduction, the question asks the cost of the works
        const reductionRate = WORKS[field.id]
        if (reductionRate && value !== undefined && ruleYear) {
          value = cents(value / loadRuleBook(ruleYear)(reductionRate))
        }
        if (value === undefined) continue
        const unit = field.unit === "titres" ? "titres" : "€"
        amounts.push({ label: field.label, value, unit, slot: { person, field: field.id }, stepId })
      }
    }
  }
  const has = (person: "you" | "partner", ...ids: PersonFieldId[]) =>
    amounts.some(({ slot, value }) => "field" in slot && slot.person === person && ids.includes(slot.field) && value > 0)

  if (has("you", "salary", "foreignSalaryNeighbour", "foreignSalaryOther")) choices.status = "Salarie"
  else if (has("you", "pension")) choices.status = "Retraite"

  // Self-employed work
  const activities = ["businessProfit", "professionIncome", "directorPay"] as const
  if (has("you", ...activities) || has("partner", ...activities)) {
    if (!choices.status && has("you", ...activities)) choices.status = "Independant"
    else choices.alsoSelfEmployed = true
    if (choices.status === "Independant") {
      choices.alsoSalary = has("you", "taxWithheld") || has("partner", "salary", "taxWithheld") ? "Oui" : "Non"
    }
    toCheck.push({
      stepId: "activity",
      message: "Activité d'indépendant : indiquez si vous avez commencé il y a 3 ans ou moins.",
    })
  }
  // Next to work as self-employed, a benefit is an extra income
  if (!choices.status && has("you", "unemployment", "sickness", "otherReplacement")) choices.status = "Allocation"
  // Copyright is no work as self-employed by itself, all others are
  const isFilled = (code: number) => (values.get(code) ?? 0) > 0 || (values.get(code + PARTNER) ?? 0) > 0
  const uncovered = UNCOVERED_CASES.filter(({ id }) => UNCOVERED_CODES[id]?.some(isFilled))
  const isSelfEmployed = choices.status === "Independant" || choices.alsoSelfEmployed
  if (uncovered.length && (isSelfEmployed || uncovered.some(({ id }) => id !== "copyright"))) {
    if (!isSelfEmployed) choices.alsoSelfEmployed = true
    choices.uncoveredCases = uncovered.map(({ id }) => id)
    toCheck.push({
      stepId: "activity",
      message: `Magifin ne calcule pas encore cette situation, lue dans votre déclaration : ${uncovered.map(({ label }) => label).join(" ; ")}.`,
    })
  }
  for (const [index, person] of PEOPLE.entries()) {
    const flags = {
      ...(total(SECONDARY_ACTIVITY_CODES.map((code) => code + index * PARTNER)) ? { secondaryActivity: 1 } : {}),
      ...(isTicked(BOX.publicServant + index * PARTNER) ? { publicServant: 1 } : {}),
      // Only withheld under the social security of employees
      ...(has(person, "directorContributionWithheld") ? { directorEmployee: 1 } : {}),
    }
    if (Object.keys(flags).length) choices[person] = flags
    total([HELPER_PAY_CODE + index * PARTNER])
  }
  if (PEOPLE.some((person) => has(person, "directorPay") && !has(person, "directorContributionWithheld"))) {
    toCheck.push({
      stepId: "activity",
      message: "Dirigeant de société : indiquez votre statut social, indépendant ou salarié.",
    })
  }
  const advances = total([ADVANCE_PAYMENTS_CODE, ADVANCE_PAYMENTS_CODE + PARTNER])
  if (advances) {
    toCheck.push({
      stepId: "activity",
      message: `Versements anticipés : le document indique ${formatAmount(advances)} € au total. Répartissez ce montant par trimestre.`,
    })
  }
  const STATUS = {
    Salarie: "Salarié(e)",
    Retraite: "Retraité(e)",
    Allocation: "Au chômage ou en maladie",
    Independant: "Indépendant(e)",
    Etudiant: "Étudiant(e)",
  }
  if (choices.status) facts.push({ label: "Statut", value: STATUS[choices.status], stepId: "status" })
  PEOPLE.forEach(splitCommuting)
  if (PEOPLE.some((person, index) => has(person, "commutingOther") && !values.has(COMMUTING_EXEMPT_CODE + index * PARTNER))) {
    toCheck.push({
      stepId: "otherIncome",
      message: "Trajets domicile-travail : indiquez s'il s'agit de transports en commun, qui sont exonérés en entier.",
    })
  }

  const contribution = Math.max(...PEOPLE.map((_, index) => values.get(CONTRIBUTION + index * PARTNER) ?? 0))
  if (contribution > MAX_SPECIAL_CONTRIBUTION) {
    toCheck.push({
      stepId: "revenu",
      message: `Cotisation spéciale : ${formatAmount(contribution)} € semble trop élevé. Vérifiez ce montant sur votre fiche 281.10.`,
    })
  }

  // Amounts and numbers of the household
  for (const [key, { codes, label }] of Object.entries(HOUSEHOLD_CODES)) {
    const value = total(codes)
    if (value === undefined) continue
    const stepId = key === "childcareCost" ? "childcare" : key === "donations" ? "expenses" : "children"
    const unit = stepId === "children" ? "nombre" : "€"
    amounts.push({ label, value, unit, slot: { household: key as HouseholdAmount }, stepId })
    if (stepId === "childcare" && value > 0) {
      // The return only counts children under 3 without childcare costs
      choices.childcareUnderThree = 0
      amounts.push({
        label: "Nombre total de jours de garde",
        value: 0,
        unit: "jours",
        slot: { household: "childcareDays" },
        stepId,
        missing:
          "Votre déclaration donne le total payé, pas le nombre de jours. Magifin en a besoin pour compter vos frais de garde. Il figure sur vos attestations : additionnez les jours de chaque enfant. Vous pouvez aussi répondre plus tard.",
      })
    }
  }

  // Family situation
  const isSeparated = isTicked(BOX.separated)
  const isWidowed = isTicked(BOX.widowed)
  const isCouple = isTicked(BOX.couple) && !isSeparated
  const isSingle = isTicked(BOX.single) || isWidowed || isSeparated
  const hasChildren = (total([...HOUSEHOLD_CODES.children!.codes, ...HOUSEHOLD_CODES.sharedChildren!.codes]) ?? 0) > 0
  const isAlone = isTicked(BOX.noOtherAdult) || !hasChildren
  if (isCouple) {
    choices.householdSituation = has("partner", "salary") ? "CoupleDeuxRevenus" : "Couple"
    choices.marriedThisYear = isTicked(BOX.marriedThisYear)
    facts.push({ label: "Situation familiale", value: "Marié(e) ou cohabitant(e) légal(e)", stepId: "situation" })
  } else if (isSingle && isAlone) {
    choices.householdSituation = "Isole"
    facts.push({ label: "Situation familiale", value: "Isolé(e)", stepId: "situation" })
  } else if (isSingle) {
    toCheck.push({
      stepId: "situation",
      message: "Situation familiale : indiquez si vous vivez seul(e) avec vos enfants ou avec un(e) partenaire.",
    })
  }
  if (isSeparated || isTicked(BOX.partnerDiedThisYear)) {
    toCheck.push({ stepId: "situation", message: "Votre situation familiale a peut-être changé. Vérifiez votre choix." })
  }
  if (isTicked(BOX.severeDisability)) {
    choices.you = { ...choices.you, severeDisability: true }
    facts.push({ label: "Handicap lourd reconnu", value: "Vous", stepId: "situation" })
  }
  if (isTicked(BOX.partnerSevereDisability)) {
    choices.partner = { ...choices.partner, severeDisability: true }
    facts.push({ label: "Handicap lourd reconnu", value: "Partenaire", stepId: "situation" })
  }

  // Without a single code about children or others, nobody is dependent. Only when the family situation was read too.
  const dependantCodes = Object.entries(HOUSEHOLD_CODES).flatMap(([key, { codes }]) => (DEPENDANTS.has(key) ? codes : []))
  const isRead = (isCouple || isSingle) && values.size > 1
  if (isRead && !dependantCodes.some((code) => values.has(code) || unsure.includes(code))) {
    Object.assign(choices, { children: 0, sharedChildren: 0, dependants66: 0, otherDependants: 0 })
    facts.push({ label: "Personnes à charge", value: "Aucune", stepId: "children" })
  }

  readLoans()

  return {
    filingYear,
    choices,
    facts,
    amounts,
    toCheck,
    notUsed: [...values].filter(([code, value]) => !used.has(code) && value > 0).map(([, value]) => value),
    unsure: unsure.length,
  }
}
