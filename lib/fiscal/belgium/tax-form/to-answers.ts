import { formatAmount } from "@/lib/amount"
import type { ForeignRow } from "@/lib/tax-form/extract"
import type { WizardAnswers } from "@/lib/wizard/answers"
import type { HouseholdAmount, ImportedAnswers } from "@/lib/wizard/import"
import {
  ACTIVITY_FIELDS,
  EXPENSE_FIELDS,
  OTHER_EXPENSE_FIELDS,
  OTHER_INCOME_GROUPS,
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
  HELPER_PAY_CODE,
  HOUSEHOLD_CODES,
  NEIGHBOURS,
  OTHER_HOME_LOAN_CODES,
  OWN_CADASTRAL_INCOME_CODE,
  OWN_HOME_LOAN_CODES,
  PERSON_CODES,
  SECONDARY_ACTIVITY_CODES,
} from "./fields"
import type { TaxFormCodes } from "./read-codes"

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
/** In euros, well above the legal yearly maximum of about 731 euros for a household */
const MAX_SPECIAL_CONTRIBUTION = 1000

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
  const STATUS = { Salarie: "Salarié(e)", Retraite: "Retraité(e)", Independant: "Indépendant(e)", Etudiant: "Étudiant(e)" }
  if (choices.status) facts.push({ label: "Statut", value: STATUS[choices.status], stepId: "status" })
  if (has("you", "commutingOther") || has("partner", "commutingOther")) {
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

  // Home. The payments are asked again, because the form does not give the year of the loan.
  const both = (codes: number[]) => codes.flatMap((code) => [code, code + PARTNER])
  const ownHome = total(both(OWN_HOME_LOAN_CODES))
  const otherHome = total(both(OTHER_HOME_LOAN_CODES))
  const cadastralIncome = total(both([OWN_CADASTRAL_INCOME_CODE]))
  if (cadastralIncome !== undefined) choices.ownCadastralIncome = cadastralIncome
  if (ownHome || otherHome) {
    choices.housingStatus = "ProprietaireAvecPret"
    choices.hasMortgagePayments = "Oui"
    choices.propertyUse = ownHome ? "HabitationPropreUnique" : "Autre"
    facts.push(
      { label: "Logement", value: "Propriétaire, avec un prêt", stepId: "housing" },
      { label: "Bien financé par le prêt", value: ownHome ? "Habitation propre" : "Autre bien", stepId: "propertyUse" },
    )
    toCheck.push({
      stepId: "mortgage",
      message: `Prêt hypothécaire : le document indique ${formatAmount((ownHome ?? 0) + (otherHome ?? 0))} €. Indiquez l'année du prêt et les montants de votre attestation.`,
    })
  }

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
