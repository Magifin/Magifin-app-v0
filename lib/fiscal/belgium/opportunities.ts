import { formatAmount } from "@/lib/amount"
import { hasChildren, receivedDividends, type WizardAnswers } from "@/lib/wizard/answers"
import { PENSION_MIN } from "@/lib/pension-rule"
import { computeHouseholdTax } from "./household/compute"
import type { RuleBook } from "./household/rule-book"
import type { HouseholdInput, PersonInput } from "./household/types"
import type { Opportunity, OpportunityDetails, PensionExample } from "./report-types"

/*
 * Server only: these texts and amounts are what people pay for, so they must not be in the browser code.
 * Every gain is the difference between two results of the tax engine.
 */

/** An opportunity with everything in it, before the access of the person is applied */
export interface FullOpportunity extends Opportunity {
  details: OpportunityDetails
  /** Most it can bring. Null when the law sets no maximum in euros for this household. */
  max: number | null
  /** Without a maximum: which part of the expense comes back */
  rate?: number
  /** Only for pension savings */
  example?: Pick<PensionExample, "people" | "isTopUp" | "before" | "incomeYear" | "limits" | "options">
}

export interface PaymentYear {
  /** Payments before 31 December of this year count */
  payBefore: number
  /** The declaration they count for */
  filingYear: number
  rule: RuleBook
}

const euros = (amount: number) => `${formatAmount(Math.round(amount * 100) / 100)} €`
const taxOf = (input: HouseholdInput, rule: RuleBook) => computeHouseholdTax(input, rule).totalTax

function changePerson(input: HouseholdInput, index: number, change: Partial<PersonInput>): HouseholdInput {
  const people = input.people.map((p, i) => (i === index ? { ...p, ...change } : p))
  return { ...input, people: people as HouseholdInput["people"] }
}

/** Fills in one field up to its maximum, for each person whose tax goes down with it */
function fillUp(
  input: HouseholdInput,
  rule: RuleBook,
  field: "dividendTaxWithheld" | "pensionSavings" | "longTermSavings",
  max: number,
  /** Less than this is not worth a payment */
  minimum = 0,
) {
  let filled = input
  let people = 0
  for (const index of input.people.keys()) {
    const missing = max - (input.people[index][field] ?? 0)
    if (missing <= 0 || missing < minimum) continue
    const option = changePerson(filled, index, { [field]: max })
    if (taxOf(filled, rule) - taxOf(option, rule) < 1) continue
    filled = option
    people += 1
  }
  return { filled, people, gain: taxOf(input, rule) - taxOf(filled, rule) }
}

/** Money that may already be spent in the income year: it only has to be declared */
function toDeclare(answers: WizardAnswers, input: HouseholdInput, rule: RuleBook): FullOpportunity[] {
  const incomeYear = input.filingYear - 1
  const found: FullOpportunity[] = []
  const isOwner = answers.housingStatus === "ProprietaireAvecPret" || answers.housingStatus === "ProprietaireSansPret"
  const gainWith = (option: HouseholdInput) => taxOf(input, rule) - taxOf(option, rule)

  if (!input.donations) {
    const gain = gainWith({ ...input, donations: 100 })
    if (gain >= 1) {
      found.push({
        id: "donations",
        title: "Dons à des associations",
        when: "now",
        max: null,
        rate: gain / 100,
        details: {
          gain: `${euros(gain)} pour 100 € de dons`,
          why: "Vos dons réduisent votre impôt. Les petits dons mensuels comptent aussi.",
          conditions: `Au moins ${rule("donation_min")} € par association et par an, à une association agréée. Maximum ${rule("donation_income_share") * 100} % de vos revenus nets.`,
          todo: `Additionnez vos dons de ${incomeYear}, puis indiquez le total.`,
          proof: "L'attestation fiscale de chaque association.",
          stepId: "expenses",
          topicId: "donations",
        },
      })
    }
  }

  if (hasChildren(answers) && !input.childcare?.cost) {
    const days = 10
    const gain = gainWith({ ...input, childcare: { cost: days * rule("childcare_day_max"), days } })
    if (gain >= 1) {
      found.push({
        id: "childcare",
        title: "Garderie, stages et camps de vos enfants",
        when: "now",
        max: null,
        rate: gain / (days * rule("childcare_day_max")),
        details: {
          gain: `Jusqu'à ${euros(gain)} pour ${days} jours de garde`,
          why: "La crèche n'est pas la seule à compter : la garderie de l'école, les stages et les camps aussi.",
          conditions: `Un organisme agréé. Maximum ${euros(rule("childcare_day_max"))} par jour et par enfant de moins de 14 ans, ou de moins de 21 ans avec un handicap lourd.`,
          todo: `Reprenez le montant et le nombre de jours de ${incomeYear} sur chaque attestation.`,
          proof: "L'attestation 281.86 de l'organisme.",
          stepId: "childcare",
        },
      })
    }
  }

  const dividends = fillUp(
    input,
    rule,
    "dividendTaxWithheld",
    rule("dividend_exempt_max") * rule("dividend_withholding_rate"),
  )
  // Only for someone who has dividends. A lower amount that is filled in has already been asked back in full.
  if (receivedDividends(answers) === "Oui" && dividends.people > 0 && input.people.every((p) => !p.dividendTaxWithheld && !p.foreignDividends)) {
    found.push({
      id: "dividends",
      title: "Impôt retenu sur vos dividendes",
      when: "now",
      max: dividends.gain,
      details: {
        gain: `Jusqu'à ${euros(dividends.gain)}`,
        why: `Une banque belge retient ${Math.round(rule("dividend_withholding_rate") * 100)} % sur vos dividendes d'actions. Une partie de cet impôt vous est rendue, si vous la demandez.`,
        conditions: `Seulement pour les premiers ${euros(rule("dividend_exempt_max"))} de dividendes de chaque personne. Les dividendes de fonds ne comptent pas.`,
        todo: `Demandez à votre banque le précompte mobilier retenu en ${incomeYear}, puis indiquez-le.`,
        proof: "Un relevé avec le nom de la société, le montant brut, l'impôt retenu et la date.",
        stepId: "otherIncome",
      },
    })
  }

  if (isOwner && input.people.every((p) => !p.roofInsulation)) {
    const invoice = 5_000
    const gain = gainWith(changePerson(input, 0, { roofInsulation: invoice }))
    if (gain >= 1) {
      found.push({
        id: "roof",
        title: "Isolation de votre toit",
        when: "now",
        max: null,
        rate: gain / invoice,
        details: {
          gain: `${euros(gain)} pour une facture de ${euros(invoice)}`,
          why: `${Math.round(rule("roof_insulation_rate") * 100)} % de votre facture viennent en moins de votre impôt.`,
          conditions: `Un logement occupé depuis au moins 5 ans et des travaux faits par un entrepreneur. Maximum ${euros(rule("roof_insulation_max"))} d'impôt en moins par habitation.`,
          todo: `Indiquez le montant de la facture payée en ${incomeYear}.`,
          proof: "La facture avec l'attestation de l'entrepreneur, et la preuve de paiement.",
          stepId: "expenses",
          topicId: "rare",
        },
      })
    }
  }
  return found
}

const pensionSaved = ({ people }: HouseholdInput) => people.reduce((total, p) => total + (p.pensionSavings ?? 0), 0)

/**
 * What the amounts bring, up to everything that counts. Only the amounts where the gain changes its pace are needed:
 * a part that is a straight line has just a start and an end.
 */
function pensionOptions(input: HouseholdInput, rule: RuleBook, max: number, high: number): PensionExample["options"] {
  const at = (perPerson: number) => {
    const { filled, gain } = fillUp(input, rule, "pensionSavings", perPerson)
    return { perPerson, paid: pensionSaved(filled) - pensionSaved(input), gain }
  }
  type Option = ReturnType<typeof at>
  const between = (low: Option, high: Option): Option[] => {
    if (high.perPerson - low.perPerson <= 1) return []
    const middle = at(Math.round((low.perPerson + high.perPerson) / 2))
    const share = (middle.perPerson - low.perPerson) / (high.perPerson - low.perPerson)
    if (Math.abs(low.gain + (high.gain - low.gain) * share - middle.gain) < 0.01) return []
    return [...between(low, middle), middle, ...between(middle, high)]
  }
  // Someone who already paid a part this year starts above it
  const paid = input.people.map((p) => p.pensionSavings ?? 0).filter((amount) => amount < max)
  const starts = [...new Set(paid.map((amount) => Math.max(PENSION_MIN, Math.ceil((amount + 1) / 10) * 10)))]
  // One euro above the first maximum, the lower rate counts for the whole amount
  const points = [...starts.filter((amount) => amount < max).sort((a, b) => a - b), max, max + 1, high].map(at)
  return points
    .flatMap((point, i) => (i === 0 ? [point] : [...between(points[i - 1], point), point]))
    .filter(({ gain }) => gain >= 1)
}

/** Advantages that need a payment before the end of the year */
function toPay(answers: WizardAnswers, input: HouseholdInput, ownRule: RuleBook, year: PaymentYear): FullOpportunity[] {
  const { rule, payBefore, filingYear } = year
  // Every year starts from zero: what an older declaration mentions was paid for that year
  const isSameYear = input.filingYear === filingYear
  const startOver = (person: PersonInput): PersonInput => ({ ...person, pensionSavings: 0, longTermSavings: 0 })
  const household = isSameYear
    ? input
    : { ...input, filingYear, people: input.people.map(startOver) as HouseholdInput["people"] }
  const found: FullOpportunity[] = []
  const perPerson = (people: number) => (people > 1 ? " par personne" : "")
  const deadline = `avant le 31 décembre ${payBefore}`
  let current = household

  // Both contracts have to start before the age of 65
  if (answers.status !== "Retraite" && !answers.bothAged66) {
    const max = rule("pension_low_max")
    const pension = fillUp(current, rule, "pensionSavings", max, PENSION_MIN)
    if (pension.people > 0) {
      const lastPaid = Math.max(...input.people.map((p) => p.pensionSavings ?? 0))
      const isTopUp = isSameYear && lastPaid > 0
      current = pension.filled
      found.push({
        id: "pension",
        title: isTopUp ? "Épargne pension à compléter" : "Épargne pension",
        when: "later",
        max: pension.gain,
        example: {
          people: pension.people,
          isTopUp,
          before:
            !isSameYear && lastPaid > 0
              ? { paidIn: input.filingYear - 1, perPerson: lastPaid, isMax: lastPaid >= ownRule("pension_low_max") }
              : null,
          incomeYear: input.filingYear - 1,
          limits: {
            low: max,
            lowRate: rule("pension_low_rate"),
            high: rule("pension_high_max"),
            highRate: rule("pension_high_rate"),
          },
          options: pensionOptions(household, rule, max, rule("pension_high_max")),
        },
        isPartner: true,
        details: {
          gain: `Jusqu'à ${euros(pension.gain)} par an`,
          why: `L'État rend ${Math.round(rule("pension_low_rate") * 100)} % de ce que vous versez, plus un peu de taxe communale. L'argent reste à vous, bloqué pour votre pension.`,
          conditions: `Entre 18 et 64 ans. Maximum ${euros(max)} par personne et par an à ce taux.`,
          todo: `Versez jusqu'à ${euros(max)}${perPerson(pension.people)} ${deadline}.`,
          proof: "L'attestation 281.60 de la banque ou de l'assureur.",
          stepId: "pension",
        },
      })
    }

    const before = computeHouseholdTax(current, rule)
    const longTerm = fillUp(current, rule, "longTermSavings", rule("long_term_max"))
    if (longTerm.people > 0) {
      // The maximum depends on the income, so the payment follows from the reduction
      const after = computeHouseholdTax(longTerm.filled, rule)
      const payments = after.people
        .map((p, i) => (p.reductions.longTermSavings - before.people[i].reductions.longTermSavings) / rule("long_term_rate"))
        .filter((payment) => payment >= 1)
        .map(euros)
      found.push({
        id: "long_term",
        title: "Épargne à long terme",
        when: "later",
        max: longTerm.gain,
        isPartner: true,
        details: {
          gain: `Jusqu'à ${euros(longTerm.gain)} par an`,
          why: "Une assurance-vie donne une réduction d'impôt en plus de l'épargne pension.",
          conditions: "Un contrat d'au moins 10 ans, commencé avant vos 65 ans. Votre maximum dépend de vos revenus et de votre prêt.",
          todo: `Versez jusqu'à ${[...new Set(payments)].join(" et ")}${payments.length > 1 && new Set(payments).size === 1 ? " par personne" : ""} ${deadline}.`,
          proof: "L'attestation annuelle de l'assureur.",
          stepId: "expenses",
        },
      })
    }
  }

  if (answers.status === "Salarie" && input.people.every((p) => !p.flexiJob)) {
    found.push({
      id: "flexi_job",
      title: "Un revenu en plus, sans impôt",
      when: "later",
      max: null,
      details: {
        gain: `Jusqu'à ${euros(rule("flexi_job_exempt_max"))} par an sans impôt`,
        why: "Un flexi-job complète votre salaire. L'employeur paie une cotisation spéciale, et vous gardez tout.",
        conditions: `Travailler déjà au moins à 4/5e temps. Maximum ${euros(rule("flexi_job_exempt_max"))} par an sans impôt.`,
        todo: "Cherchez un employeur dans un secteur autorisé, comme l'horeca ou le commerce.",
        proof: "La fiche de salaire de l'employeur.",
      },
    })
  }
  return found
}

export function findOpportunities(
  answers: WizardAnswers,
  input: HouseholdInput,
  rule: RuleBook,
  year: PaymentYear,
): FullOpportunity[] {
  return [...toDeclare(answers, input, rule), ...toPay(answers, input, rule, year)]
}
