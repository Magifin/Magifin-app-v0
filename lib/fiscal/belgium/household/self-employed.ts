import type { RuleBook } from "./rule-book"
import type { HouseholdInput, PersonInput } from "./types"

const positive = (value = 0) => Math.max(0, value)
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

/** Net income of each activity, before a loss is set against other income. Negative is a loss. */
export interface ActivityIncome {
  /** Trade, craft or farming ("bénéfices") */
  business: number
  /** Liberal professions ("profits") */
  profession: number
  director: number
  helper: number
}

export const ACTIVITIES = ["business", "profession", "director", "helper"] as const

/** Art. 51, 4°: standard expenses of the liberal professions */
function professionStandard(base: number, rule: RuleBook): number {
  let from = 0
  let expenses = 0
  for (const step of [1, 2, 3, 4]) {
    const upTo = step < 4 ? rule(`profession_expenses_${step}`) : Infinity
    expenses += positive(Math.min(base, upTo) - from) * rule(`profession_expenses_rate_${step}`)
    from = upTo
  }
  return Math.min(expenses, rule("profession_expenses_max"))
}

/**
 * What counts for each activity before a choice is made: income minus social contributions, the
 * standard expenses, and the pay of a helping partner, which is an actual expense.
 */
export function activityExpenses(person: PersonInput, rule: RuleBook) {
  const helperPaid = positive(person.helperPaid)
  const paidByBusiness = positive(person.businessProfit) >= positive(person.professionIncome)
  const gains = positive(person.normalGains)
  const gainsOfProfession = !positive(person.businessProfit) && positive(person.professionIncome) > 0
  const isActive = positive(person.businessProfit) > 0 || gainsOfProfession
  const of = (
    gross: number | undefined,
    contributions: number | undefined,
    standard: (base: number) => number,
    { gains = 0, helperPaid = 0 } = {},
  ) => {
    const base = positive(gross) + gains - positive(contributions)
    return { base, standard: standard(positive(base)), helperPaid }
  }
  const share = (name: string) => (base: number) =>
    Math.min(base * rule(`${name}_expenses_rate`), rule(`${name}_expenses_max`))

  return {
    /** Gains after the activity ended have no standard expenses */
    gainsApart: isActive ? 0 : gains,
    business: of(person.businessProfit, person.businessContributions, share("business"), {
      gains: isActive && !gainsOfProfession ? gains : 0,
      helperPaid: paidByBusiness ? helperPaid : 0,
    }),
    profession: of(person.professionIncome, person.professionContributions, (base) => professionStandard(base, rule), {
      gains: gainsOfProfession ? gains : 0,
      helperPaid: paidByBusiness ? 0 : helperPaid,
    }),
    director: of(person.directorPay, person.directorContributions, share("director")),
    helper: of(person.helperPay, person.helperContributions, share("helper")),
  }
}

/**
 * Art. 49 to 53: income minus social contributions, then the higher of the standard and the actual
 * expenses. The pay of a helping partner is an actual expense. Each category has its own maximum.
 * Gains taxed with the normal scale count for the standard expenses, except after the activity ended.
 */
export function activityIncome(person: PersonInput, rule: RuleBook): ActivityIncome {
  const { gainsApart, ...activities } = activityExpenses(person, rule)
  const net = (activity: (typeof ACTIVITIES)[number], actual: number | undefined) => {
    const { base, standard, helperPaid } = activities[activity]
    return base - Math.max(standard, positive(actual) + helperPaid)
  }
  const business = net("business", person.businessExpenses)
  const profession = net("profession", person.professionExpenses)

  // Art. 68: the investment deduction cannot create a loss
  const deduction = positive(person.investmentDeduction)
  const fromBusiness = Math.min(deduction, positive(business))
  return {
    business: business - fromBusiness + gainsApart,
    profession: profession - Math.min(deduction - fromBusiness, positive(profession)),
    director: net("director", person.directorExpenses),
    helper: net("helper", person.helperExpenses),
  }
}

/** Activities that owe the surcharge when too little was paid in advance (art. 157) */
export function surchargedActivities(rule: RuleBook): (keyof ActivityIncome)[] {
  return rule("advance_surcharge_business") ? [...ACTIVITIES] : ["director"]
}

/** The household as if the surcharged activities were its only income (commentary 157/9 to 157/12) */
export function onlySurchargedIncome(input: HouseholdInput, rule: RuleBook): HouseholdInput {
  const kept = surchargedActivities(rule)
  const strip = (p: PersonInput): PersonInput => {
    const other: PersonInput = {
      salary: 0,
      severeDisability: p.severeDisability,
      pensionSavings: p.pensionSavings,
      longTermSavings: p.longTermSavings,
      serviceVouchers: p.serviceVouchers,
      housingBonus: p.housingBonus,
      employerShares: p.employerShares,
      startupShares: p.startupShares,
      smallStartupShares: p.smallStartupShares,
      growthShares: p.growthShares,
    }
    // Art. 164: no surcharge in the first three years
    if (p.starter) return other
    const director = {
      directorPay: p.directorPay,
      directorContributions: p.directorContributions,
      directorExpenses: p.directorExpenses,
    }
    if (!kept.includes("business")) return { ...other, ...director }
    return {
      ...other,
      ...director,
      businessProfit: p.businessProfit,
      businessContributions: p.businessContributions,
      businessExpenses: p.businessExpenses,
      professionIncome: p.professionIncome,
      professionContributions: p.professionContributions,
      professionExpenses: p.professionExpenses,
      helperPaid: p.helperPaid,
      helperPay: p.helperPay,
      helperContributions: p.helperContributions,
      helperExpenses: p.helperExpenses,
      investmentDeduction: p.investmentDeduction,
      previousLosses: p.previousLosses,
    }
  }
  return { ...input, people: input.people.map(strip) as HouseholdInput["people"] }
}

const QUARTERS = [1, 2, 3, 4] as const

/** What was paid in advance, per quarter */
export const advancePayments = (p: PersonInput): number[] =>
  [p.advancePayment1, p.advancePayment2, p.advancePayment3, p.advancePayment4].map(positive)

/**
 * Art. 157 to 165: surcharge of one person, and the payments that were needed to avoid it.
 * `credited` is the withheld tax and the refundable credits on the same income (commentary 157/14).
 */
export function advanceSurcharge(tax: number, credited: number, payments: number[], rule: RuleBook) {
  const base = positive(tax * rule("advance_tax_factor") - credited)
  let left = base * rule("advance_surcharge_rate")
  const used = QUARTERS.map((quarter, i) => {
    const rate = rule(`advance_credit_rate_${quarter}`)
    const needed = Math.min(payments[i], left / rate)
    left -= needed * rate
    return needed
  })
  const surcharge = left * rule("advance_surcharge_share")
  const minimum = Math.max(rule("advance_surcharge_min"), base * rule("advance_surcharge_min_share"))
  return { surcharge: surcharge < minimum ? 0 : surcharge, used }
}

/** Art. 175 to 177: bonus on payments that were not needed to avoid the surcharge */
export function advanceBonus(totalTax: number, credited: number, payments: number[], used: number[], rule: RuleBook) {
  let room = positive(totalTax * rule("advance_tax_factor") - credited - sum(used))
  return sum(
    QUARTERS.map((quarter, i) => {
      const counted = Math.min(payments[i] - used[i], room)
      room -= counted
      return counted * rule(`advance_bonus_rate_${quarter}`)
    }),
  )
}

/** Share of the low-activity credit that belongs to income with a surcharge (commentary 157/14) */
export function surchargedShareOfCredit(activity: ActivityIncome, publicSalary: number, rule: RuleBook): number {
  const total = sum(ACTIVITIES.map((kind) => positive(activity[kind]))) + publicSalary
  const surcharged = sum(surchargedActivities(rule).map((kind) => positive(activity[kind])))
  return total > 0 ? surcharged / total : 0
}

/**
 * Art. 289ter: refundable credit for a low income from self-employed work or from a permanent
 * position in the public sector.
 */
export function lowActivityCredit(
  net: { activity: ActivityIncome; publicSalary: number; work: number; total: number },
  secondary: boolean,
  rule: RuleBook,
): number {
  const own = secondary ? 0 : positive(net.activity.business + net.activity.profession + net.activity.director)
  const helper = secondary ? 0 : positive(net.activity.helper)
  const activity = own + helper + net.publicSalary
  if (activity <= 0 || net.work <= 0 || net.total > rule("low_activity_max_income")) return 0
  const from = rule("low_activity_from")
  const fullFrom = rule("low_activity_full_from")
  const fullTo = rule("low_activity_full_to")
  const limit = rule("low_activity_max_income")
  const scale = Math.min(
    1,
    positive((activity - from) / (fullFrom - from)),
    positive((limit - activity) / (limit - fullTo)),
  )
  const capByTotal = Math.min(1, positive((limit - net.total) / (limit - fullTo)))
  const amount =
    (own * rule("low_activity_credit") +
      helper * rule("low_activity_credit_helper") +
      net.publicSalary * rule("low_activity_credit_public")) /
    activity
  return amount * Math.min(scale * Math.min(1, activity / net.work), capByTotal)
}
