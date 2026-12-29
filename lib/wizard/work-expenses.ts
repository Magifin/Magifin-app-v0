import data from "@/lib/fiscal/belgium/data/work-expenses.json"
import { toPeople } from "@/lib/fiscal/belgium/household/from-wizard"
import type { RuleBook } from "@/lib/fiscal/belgium/household/rule-book"
import { activityExpenses } from "@/lib/fiscal/belgium/household/self-employed"
import { standardWorkExpenses } from "@/lib/fiscal/belgium/household/work-pay"
import { getDefaultTaxYear } from "@/lib/fiscal/tax-year"
import { formatAmount } from "@/lib/amount"
import type { WizardAnswers } from "@/lib/wizard/answers"
import type { PersonFieldId } from "@/lib/wizard/person-fields"

/** Adds up what someone paid for their work, and compares it with the standard amount of the law */

/** The amounts this can fill in, and the activity they belong to */
const ACTIVITY_OF = {
  actualWorkExpenses: "employee",
  businessExpenses: "business",
  professionExpenses: "profession",
  directorExpenses: "director",
  helperExpenses: "helper",
} as const

export type ExpenseFieldId = keyof typeof ACTIVITY_OF
export const EXPENSE_FIELD_IDS = Object.keys(ACTIVITY_OF) as ExpenseFieldId[]
export const isExpenseField = (id: PersonFieldId): id is ExpenseFieldId => id in ACTIVITY_OF

export type ExpenseOwner = "you" | "partner"

export const EXPENSE_IDS = [
  "trip",
  "car",
  "office",
  "phone",
  "gear",
  "food",
  "gift",
  "rent",
  "pros",
  "learn",
  "wear",
  "more",
] as const
export type ExpenseId = (typeof EXPENSE_IDS)[number]

/** Every answer an expense can have */
const VALUE_IDS = [
  "mode",
  "newCar",
  "km",
  "days",
  "repaid",
  "cost",
  "fuel",
  "bought",
  "workKm",
  "allKm",
  "co2",
  "area",
  "home",
  "part",
  "years",
] as const

export type ExpenseValues = Record<string, number | string>

/** What was typed for each expense. It stays with the simulation, so it can be changed later. */
export interface ExpenseDetails {
  chosen: ExpenseId[]
  values: Partial<Record<ExpenseId, ExpenseValues>>
}

export type AllExpenseDetails = Partial<Record<ExpenseOwner, Partial<Record<ExpenseFieldId, ExpenseDetails>>>>

interface Context {
  taxYear: number
  isEmployee: boolean
}

export interface ExpenseAmount {
  id: string
  label: string
  unit: "€" | "km" | "jours" | "m²" | "%" | "g/km"
  isOptional?: boolean
  max?: number
  /** Where to find it */
  help?: string
  /** Above this, it is probably a typing mistake */
  unusualAbove?: number
}

export interface ExpenseChoice {
  id: string
  question: string
  options: { value: string; label: string }[]
  /** Already chosen, because it fits most people */
  preset?: string
  /** Only asked after another answer */
  isAsked?: (choice: (id: string) => string | undefined) => boolean
}

interface Counted {
  amount: number
  /** How Magifin got there */
  how: string
}

interface Expense {
  label: string
  description: string
  /** Not for employees */
  isSelfEmployedOnly?: boolean
  choices?: (context: Context) => ExpenseChoice[]
  amounts: (choice: (id: string) => string | undefined, context: Context) => ExpenseAmount[]
  info: (context: Context) => string
  count: (
    value: (id: string) => number,
    choice: (id: string) => string | undefined,
    context: Context,
  ) => Counted
}

type YearRules = (typeof data.years)["2026"] | (typeof data.years)["2025"]

const rulesOf = (taxYear: number): YearRules => {
  const rules = (data.years as Record<string, YearRules>)[taxYear]
  if (!rules) throw new Error(`No rules for work expenses in declaration year ${taxYear}`)
  return rules
}

const percent = (share: number) => `${formatAmount(Math.round(share * 1000) / 10)}\u00A0%`
const euros = (amount: number) => `${formatAmount(amount)}\u00A0€`
const ratio = (part: number, whole: number) => (whole > 0 ? Math.min(1, part / whole) : 0)
const YES_COUNTS = "Compte entièrement"

const total = (label = "Total payé dans l'année"): ExpenseAmount[] => [{ id: "cost", label, unit: "€" }]
const inFull = (value: (id: string) => number): Counted => ({ amount: value("cost"), how: YES_COUNTS })

/** A car with CO2 emissions bought from 1 January 2026 no longer counts. It exists from income 2026 on. */
const hasNewCars = ({ taxYear }: Context) => taxYear >= 2027

/** The part of the costs of a car that counts. Without the CO2, the lowest one. */
export function carShare(taxYear: number, bought: string | undefined, fuel: string | undefined, co2: number): number {
  if (fuel === "electric") return 1
  if (bought === "since2026") return 0
  const { base, perGram, coefficient, highEmission, lowest, lowestHighEmission } = data.carRates
  const { lowestBefore2018, highestSinceJuly2023 } = rulesOf(taxYear)
  // Art. 66: rounded to a tenth of a percent
  const formula =
    co2 > 0 ? Math.round((base - perGram * coefficient[fuel === "diesel" ? "diesel" : "petrol"] * co2) * 1000) / 1000 : 0
  if (bought === "sinceJuly2023" && highestSinceJuly2023 !== null) {
    return Math.max(0, Math.min(highestSinceJuly2023, formula))
  }
  const floor =
    bought === "before2018" ? lowestBefore2018 : co2 === 0 || co2 >= highEmission ? lowestHighEmission : lowest
  return Math.min(1, Math.max(floor, formula))
}

export const EXPENSES: Record<ExpenseId, Expense> = {
  trip: {
    label: "Trajets domicile-travail",
    description: "Voiture, vélo, train ou bus",
    choices: (context) => [
      {
        id: "mode",
        question: "Comment allez-vous au travail\u00A0?",
        options: [
          { value: "car", label: "Voiture" },
          { value: "bike", label: "Vélo" },
          { value: "public", label: "Train, bus" },
        ],
      },
      ...(hasNewCars(context)
        ? [
            {
              id: "newCar",
              question: "En voiture : est-ce une voiture essence ou diesel achetée depuis janvier 2026\u00A0?",
              options: [
                { value: "no", label: "Non" },
                { value: "yes", label: "Oui" },
              ],
              preset: "no",
              isAsked: (choice: (id: string) => string | undefined) => choice("mode") === "car",
            },
          ]
        : []),
    ],
    amounts: (choice, { isEmployee }) => [
      ...(choice("mode") === "public"
        ? total("Abonnements et billets de l'année")
        : [
            { id: "km", label: "Distance, aller simple", unit: "km" as const, unusualAbove: 150 },
            { id: "days", label: "Jours au travail dans l'année", unit: "jours" as const, max: 366 },
          ]),
      ...(isEmployee
        ? [{ id: "repaid", label: "Remboursé par votre employeur", unit: "€" as const, isOptional: true }]
        : []),
    ],
    info: ({ taxYear, isEmployee }) => {
      const { carPerKm, bikePerKm } = rulesOf(taxYear)
      return `En voiture, le montant est fixe : ${euros(carPerKm)} par kilomètre, essence comprise. À vélo : ${euros(bikePerKm)}. ${
        isEmployee
          ? "Avec les frais réels, ce que votre employeur rembourse devient imposable : Magifin en tient compte."
          : "Seulement vers votre lieu de travail fixe. Vos visites chez des clients vont dans « Voiture »."
      }`
    },
    count: (value, choice, { taxYear, isEmployee }) => {
      if (choice("mode") === "public") return { amount: value("cost"), how: "Le prix payé compte entièrement" }
      const isBike = choice("mode") === "bike"
      const { carPerKm, bikePerKm } = rulesOf(taxYear)
      const km = value("km") * 2 * value("days")
      if (!isBike && choice("newCar") === "yes") {
        return { amount: 0, how: "Une voiture essence ou diesel achetée depuis 2026 ne compte plus" }
      }
      const cost = km * (isBike ? bikePerKm : carPerKm)
      const how = `${formatAmount(km)} km à ${euros(isBike ? bikePerKm : carPerKm)}`
      // The bike allowance has no box of its own in the questionnaire, so it is taken off here
      const repaid = isBike && isEmployee ? value("repaid") : 0
      return repaid > 0
        ? { amount: Math.max(0, cost - repaid), how: `${how}, moins ${euros(repaid)} remboursés` }
        : { amount: cost, how }
    },
  },
  car: {
    label: "Voiture",
    description: "Visites de clients, livraisons",
    isSelfEmployedOnly: true,
    choices: (context) => [
      {
        id: "fuel",
        question: "Quel moteur\u00A0?",
        options: [
          { value: "petrol", label: "Essence" },
          { value: "diesel", label: "Diesel" },
          { value: "electric", label: "Électrique" },
          { value: "plugIn", label: "Hybride rechargeable" },
        ],
      },
      {
        id: "bought",
        question: "Quand l'avez-vous achetée\u00A0?",
        options: [
          { value: "before2018", label: "Avant 2018" },
          { value: "beforeJuly2023", label: "De 2018 à juin 2023" },
          ...(hasNewCars(context)
            ? [
                { value: "sinceJuly2023", label: "De juillet 2023 à 2025" },
                { value: "since2026", label: "Depuis 2026" },
              ]
            : [{ value: "sinceJuly2023", label: "Depuis juillet 2023" }]),
        ],
        isAsked: (choice) => ["petrol", "diesel"].includes(choice("fuel") ?? ""),
      },
    ],
    amounts: (choice) => [
      {
        id: "cost",
        label: choice("fuel") === "plugIn" ? "Part déductible de vos frais" : "Tous les frais de l'année",
        unit: "€",
      },
      { id: "workKm", label: "Kilomètres pour le travail", unit: "km" },
      { id: "allKm", label: "Kilomètres au total", unit: "km" },
      ...(["electric", "plugIn"].includes(choice("fuel") ?? "") || choice("bought") === "since2026"
        ? []
        : [
            {
              id: "co2",
              label: "CO₂ de la voiture",
              unit: "g/km" as const,
              max: 999,
              help: "Certificat d'immatriculation, code V.7. Pas indiqué\u00A0? Certificat de conformité, point 49.",
            },
          ]),
    ],
    info: () =>
      "Carburant, assurance, taxe, entretien, leasing ou part du prix d'achat. Plus la voiture pollue, moins elle compte. Hybride sans prise : choisissez son carburant. Hybride rechargeable : le pourcentage dépend de la batterie, votre comptable ou votre garage peut vous le donner. Les trajets vers votre lieu de travail fixe ne vont pas ici.",
    count: (value, choice, { taxYear }) => {
      const work = ratio(value("workKm"), value("allKm"))
      if (choice("fuel") === "plugIn") {
        return { amount: value("cost") * work, how: `${percent(work)} pour le travail` }
      }
      const share = carShare(taxYear, choice("bought"), choice("fuel"), value("co2"))
      return {
        amount: value("cost") * work * share,
        how: `${percent(work)} pour le travail, dont ${percent(share)} déductible`,
      }
    },
  },
  office: {
    label: "Bureau à la maison",
    description: "Une pièce ou un coin pour travailler",
    amounts: () => [
      { id: "cost", label: "Énergie, assurance, loyer ou intérêts", unit: "€" },
      { id: "area", label: "Surface du bureau", unit: "m²" },
      { id: "home", label: "Surface du logement", unit: "m²" },
    ],
    info: () =>
      "L'espace doit vraiment servir au travail. Une table de salle à manger ne suffit pas. Ne comptez pas ce que votre employeur rembourse déjà pour le télétravail.",
    count: (value) => {
      const share = ratio(value("area"), value("home"))
      return { amount: value("cost") * share, how: `${percent(share)} de votre logement` }
    },
  },
  phone: {
    label: "Téléphone et internet",
    description: "La part utilisée pour le travail",
    amounts: () => [...total(), { id: "part", label: "Part pour le travail", unit: "%", max: 100 }],
    info: () => "Estimez une part réaliste. 100\u00A0% est rarement accepté pour un téléphone aussi privé.",
    count: (value) => ({
      amount: value("cost") * ratio(value("part"), 100),
      how: `${percent(ratio(value("part"), 100))} pour le travail`,
    }),
  },
  gear: {
    label: "Ordinateur et matériel",
    description: "Écran, bureau, outils",
    choices: () => [
      {
        id: "years",
        question: "Sur combien d'années le compter\u00A0?",
        options: [
          { value: "1", label: "1 an" },
          { value: "3", label: "3 ans" },
          { value: "5", label: "5 ans" },
          { value: "10", label: "10 ans" },
        ],
        preset: "3",
      },
    ],
    amounts: () => [
      { id: "cost", label: "Prix payé", unit: "€" },
      { id: "part", label: "Part pour le travail", unit: "%", max: 100 },
    ],
    info: () =>
      "Un achat qui sert plusieurs années se compte sur sa durée de vie. Souvent 3 ans pour un ordinateur, 5 à 10 ans pour des meubles. Un petit achat peut compter en une fois.",
    count: (value, choice) => {
      const years = Number(choice("years") ?? 1)
      return {
        amount: (value("cost") * ratio(value("part"), 100)) / years,
        how: years === 1 ? "Compté en une fois" : `Compté sur ${years} ans, donc aussi les autres années`,
      }
    },
  },
  food: {
    label: "Restaurant",
    description: "Repas avec un client",
    isSelfEmployedOnly: true,
    amounts: () => total(),
    info: () => "Notez le nom du client sur chaque ticket.",
    count: (value) => ({
      amount: value("cost") * data.restaurant,
      how: `${percent(data.restaurant)} de ${euros(value("cost"))}`,
    }),
  },
  gift: {
    label: "Cadeaux et réceptions",
    description: "Pour vos clients",
    isSelfEmployedOnly: true,
    amounts: () => total(),
    info: () => "Un lien direct avec votre activité est nécessaire.",
    count: (value) => ({
      amount: value("cost") * data.gifts,
      how: `${percent(data.gifts)} de ${euros(value("cost"))}`,
    }),
  },
  rent: {
    label: "Local professionnel",
    description: "Loyer, énergie, assurance",
    isSelfEmployedOnly: true,
    amounts: () => total(),
    info: () => "Un local utilisé seulement pour votre activité.",
    count: inFull,
  },
  pros: {
    label: "Comptable et assurances",
    description: "Honoraires, responsabilité civile",
    isSelfEmployedOnly: true,
    amounts: () => total(),
    info: () => "Sans vos cotisations sociales : elles sont déjà comptées à part.",
    count: inFull,
  },
  learn: {
    label: "Formation",
    description: "Cours, livres, conférences",
    amounts: () => total(),
    info: () => "La formation doit être liée à votre travail actuel.",
    count: inFull,
  },
  wear: {
    label: "Vêtements de travail",
    description: "Casque, chaussures de sécurité, toge",
    amounts: () => total(),
    info: () => "Seulement des vêtements propres au métier. Un costume de ville ne compte pas.",
    count: inFull,
  },
  more: {
    label: "Autre dépense",
    description: "Cotisation, logiciel, fournitures",
    amounts: () => total(),
    info: () => "Une dépense utile à votre travail, que vous avez payée vous-même, avec une preuve.",
    count: inFull,
  },
}

export const emptyExpenses: ExpenseDetails = { chosen: [], values: {} }

export const contextOf = (answers: WizardAnswers, field: ExpenseFieldId): Context => ({
  taxYear: answers.taxYear ?? getDefaultTaxYear(),
  isEmployee: field === "actualWorkExpenses",
})

export const expensesFor = ({ isEmployee }: Context) =>
  EXPENSE_IDS.filter((id) => !isEmployee || !EXPENSES[id].isSelfEmployedOnly)

const cents = (amount: number) => Math.round(amount * 100) / 100

/** The questions of one expense, with what was answered and what it counts for */
export function describeExpense(details: ExpenseDetails, id: ExpenseId, context: Context) {
  const { choices: choicesOf, amounts: amountsOf, count } = EXPENSES[id]
  const values = details.values[id] ?? {}
  const all = choicesOf?.(context) ?? []
  const choice = (key: string) => {
    const found = all.find((item) => item.id === key)
    return found?.options.some(({ value }) => value === values[key]) ? String(values[key]) : found?.preset
  }
  const value = (key: string) => (typeof values[key] === "number" ? (values[key] as number) : 0)
  const amounts = amountsOf(choice, context)
  const choices = all.filter(({ isAsked }) => !isAsked || isAsked(choice))
  const isComplete =
    choices.every((item) => choice(item.id) !== undefined) &&
    amounts.every((item) => item.isOptional || value(item.id) > 0)
  const counted = isComplete ? count(value, choice, context) : null
  return { choices, amounts, choice, values, counted: counted && { ...counted, amount: cents(counted.amount) } }
}

export const isExpenseComplete = (details: ExpenseDetails, id: ExpenseId, context: Context) =>
  describeExpense(details, id, context).counted !== null

/** Everything that is filled in completely */
export const countExpenses = (details: ExpenseDetails, context: Context) =>
  cents(details.chosen.reduce((sum, id) => sum + (describeExpense(details, id, context).counted?.amount ?? 0), 0))

export const detailsOf = (answers: WizardAnswers, owner: ExpenseOwner, field: ExpenseFieldId) =>
  answers.expenseDetails[owner]?.[field] ?? emptyExpenses

export interface Comparison {
  /** What the law counts without any proof */
  standard: number
  /** The real expenses, without what they make taxable */
  net: number
  /** What the employer repaid, that becomes taxable with real expenses */
  repaid: number
  /** Pay of a helping partner, which already counts as a real expense */
  helperPaid: number
  isBetter: boolean
}

/** Rate and maximum of the standard amount. The rate of a profession goes down as the income goes up. */
const STANDARD_RULES: Record<ExpenseFieldId, { rate?: string; max: string }> = {
  actualWorkExpenses: { rate: "work_expenses_rate", max: "work_expenses_max" },
  businessExpenses: { rate: "business_expenses_rate", max: "business_expenses_max" },
  professionExpenses: { max: "profession_expenses_max" },
  directorExpenses: { rate: "director_expenses_rate", max: "director_expenses_max" },
  helperExpenses: { rate: "helper_expenses_rate", max: "helper_expenses_max" },
}

/** How the law sets the standard amount, for someone whose income is not known yet */
export function describeStandard(field: ExpenseFieldId, rule: RuleBook) {
  const { rate, max } = STANDARD_RULES[field]
  return {
    max: rule(max),
    text: `${rate ? percent(rule(rate)) : "une partie"} de votre revenu, avec un maximum de ${euros(rule(max))}`,
  }
}

/** The income that the standard amount is a part of. The pay of a helping partner is with the one who pays it. */
export const INCOME_OF: Record<ExpenseFieldId, PersonFieldId> = {
  actualWorkExpenses: "salary",
  businessExpenses: "businessProfit",
  professionExpenses: "professionIncome",
  directorExpenses: "directorPay",
  helperExpenses: "helperPaid",
}

/** The real expenses against the standard amount of this person */
export function compareExpenses(
  answers: WizardAnswers,
  owner: ExpenseOwner,
  field: ExpenseFieldId,
  expenses: number,
  rule: RuleBook,
): Comparison | null {
  const person = toPeople(answers)[owner === "you" ? 0 : 1]
  if (!person) return null
  const activity = ACTIVITY_OF[field]
  const { standard, repaid, helperPaid } =
    activity === "employee"
      ? (({ standard, commutingExempt }) => ({ standard, repaid: commutingExempt, helperPaid: 0 }))(
          standardWorkExpenses(person, rule),
        )
      : { ...activityExpenses(person, rule)[activity], repaid: 0 }
  const net = cents(expenses + helperPaid - repaid)
  return { standard: cents(standard), net, repaid, helperPaid, isBetter: expenses > 0 && net > cents(standard) }
}

const setField = (answers: WizardAnswers, owner: ExpenseOwner, field: PersonFieldId, value: number | undefined) => ({
  ...answers,
  [owner]: { ...answers[owner], [field]: value },
})

/** Whether the amount that counts comes from this calculation, and was not typed */
export function isCalculated(answers: WizardAnswers, owner: ExpenseOwner, field: ExpenseFieldId): boolean {
  const used = answers[owner][field]
  return used !== undefined && used > 0 && used === countExpenses(detailsOf(answers, owner, field), contextOf(answers, field))
}

export const applyExpenses = (answers: WizardAnswers, owner: ExpenseOwner, field: ExpenseFieldId) =>
  setField(
    answers,
    owner,
    field,
    countExpenses(detailsOf(answers, owner, field), contextOf(answers, field)) || undefined,
  )

/** The standard amount again. What was filled in stays, to change it later. */
export const applyStandard = (answers: WizardAnswers, owner: ExpenseOwner, field: ExpenseFieldId) =>
  setField(answers, owner, field, undefined)

/** Box of the salary certificate that holds the repayment of a trip. A bike allowance has none. */
const REPAID_FIELD: Record<string, PersonFieldId | undefined> = {
  car: "commutingOther",
  public: "commutingPublicTransport",
}

/** The repayment of the employer is one amount: here, and on the page about the other income */
function followRepaid(answers: WizardAnswers, owner: ExpenseOwner, before: ExpenseValues, now: ExpenseValues) {
  const [oldField, newField] = [REPAID_FIELD[before.mode], REPAID_FIELD[now.mode]]
  let next = answers
  if (oldField && oldField !== newField && answers[owner][oldField] === before.repaid) {
    next = setField(next, owner, oldField, undefined)
  }
  return newField ? setField(next, owner, newField, (now.repaid as number) || undefined) : next
}

/** What was typed changed. An amount that came from the calculation follows. */
export function changeExpenses(
  answers: WizardAnswers,
  owner: ExpenseOwner,
  field: ExpenseFieldId,
  change: (details: ExpenseDetails) => ExpenseDetails,
): WizardAnswers {
  const before = detailsOf(answers, owner, field)
  let details = change(before)
  const [oldTrip, trip] = [before.values.trip ?? {}, details.values.trip ?? {}]
  const isTripChanged = oldTrip.mode !== trip.mode || oldTrip.repaid !== trip.repaid
  // The repayment can already be known, from the tax return or the salary certificate
  const known = REPAID_FIELD[trip.mode] && answers[owner][REPAID_FIELD[trip.mode]!]
  if (oldTrip.mode !== trip.mode && trip.repaid === undefined && known) {
    details = { ...details, values: { ...details.values, trip: { ...trip, repaid: known } } }
  }
  const saved: WizardAnswers = {
    ...answers,
    expenseDetails: {
      ...answers.expenseDetails,
      [owner]: { ...answers.expenseDetails[owner], [field]: details },
    },
  }
  const next =
    field === "actualWorkExpenses" && isTripChanged
      ? followRepaid(saved, owner, oldTrip, details.values.trip ?? {})
      : saved
  return isCalculated(answers, owner, field) ? applyExpenses(next, owner, field) : next
}

/** Expenses received from a browser. Anything that does not belong here is left out. */
export function readExpenseDetails(value: unknown): AllExpenseDetails {
  const isObject = (item: unknown): item is Record<string, unknown> =>
    typeof item === "object" && item !== null && !Array.isArray(item)
  const isValid = (item: unknown) =>
    typeof item === "number"
      ? Number.isFinite(item) && item >= 0 && item < 1e9
      : typeof item === "string" && /^[a-zA-Z0-9]{1,20}$/.test(item)
  const readOne = (item: unknown): ExpenseDetails | null => {
    if (!isObject(item) || !Array.isArray(item.chosen)) return null
    const { chosen, values } = item
    return {
      chosen: EXPENSE_IDS.filter((id) => chosen.includes(id)),
      values: Object.fromEntries(
        EXPENSE_IDS.flatMap((id) => {
          const typed = isObject(values) ? values[id] : undefined
          if (!isObject(typed)) return []
          const kept = VALUE_IDS.filter((key) => isValid(typed[key])).map((key) => [key, typed[key]])
          return kept.length ? [[id, Object.fromEntries(kept)]] : []
        }),
      ),
    }
  }
  const read: AllExpenseDetails = {}
  if (!isObject(value)) return read
  for (const owner of ["you", "partner"] as const) {
    const ofPerson = value[owner]
    if (!isObject(ofPerson)) continue
    const fields = EXPENSE_FIELD_IDS.flatMap((field) => {
      const details = readOne(ofPerson[field])
      return details ? [[field, details]] : []
    })
    if (fields.length) read[owner] = Object.fromEntries(fields)
  }
  return read
}
