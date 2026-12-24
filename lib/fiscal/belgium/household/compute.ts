import { loadRuleBook, type RuleBook } from "./rule-book"
import type {
  ChildrenInput,
  HouseholdInput,
  HouseholdResult,
  PersonInput,
  PersonResult,
} from "./types"

type Bracket = [upTo: number, rate: number]

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
const positive = (value = 0) => Math.max(0, value)

function brackets(rule: RuleBook, name: "bracket" | "exempt_bracket"): Bracket[] {
  const limits = name === "bracket" ? 3 : 4
  const rateName = name === "bracket" ? "bracket_rate" : "exempt_rate"
  return Array.from({ length: limits + 1 }, (_, i) => [
    i < limits ? rule(`${name}_${i + 1}`) : Infinity,
    rule(`${rateName}_${i + 1}`),
  ])
}

function taxOn(income: number, scale: Bracket[]): number {
  let from = 0
  let tax = 0
  for (const [upTo, rate] of scale) {
    tax += positive(Math.min(income, upTo) - from) * rate
    from = upTo
  }
  return tax
}

/** Art. 51: the higher of the standard amount and the actual expenses */
function workIncome(person: PersonInput, rule: RuleBook): number {
  const salary = positive(person.salary)
  const standard = Math.min(salary * rule("work_expenses_rate"), rule("work_expenses_max"))
  return positive(salary - Math.max(standard, positive(person.actualWorkExpenses)))
}

/**
 * Art. 87 and 88: the partner with the lower income receives part of the other's income,
 * up to 30% of the total. The maximum includes the income that partner already has.
 */
function maritalShare(incomes: number[], input: HouseholdInput, rule: RuleBook): number {
  if (incomes.length < 2) return 0
  const max = rule(input.bothAged66 ? "marital_max_66" : "marital_max")
  return positive(Math.min(sum(incomes) * rule("marital_rate"), max) - Math.min(...incomes))
}

/** Art. 132: extra tax-free amount for one group of children */
function childSupplement(children: ChildrenInput | undefined, rule: RuleBook): number {
  if (!children || children.count <= 0) return 0
  const count = children.count + (children.severeDisability ?? 0)
  const listed = rule(`child_${Math.min(count, 4)}`) + Math.max(0, count - 4) * rule("child_extra")
  return listed + (children.underThree ?? 0) * rule("child_under_3")
}

function countChildren(children?: ChildrenInput): number {
  return children && children.count > 0 ? children.count + (children.severeDisability ?? 0) : 0
}

/** 1 up to the full limit, then down to 0 at the last limit (art. 133 and 145/35) */
function lowIncomeFactor(income: number, work: number, rule: RuleBook): number {
  if (work < rule("single_parent_min_work_income")) return 0
  const full = rule("single_parent_low_income_full")
  const limit = rule("single_parent_low_income_limit")
  return Math.min(1, positive((limit - income) / (limit - full)))
}

function personReductions(person: PersonInput, taxable: number, input: HouseholdInput, rule: RuleBook) {
  const savings = positive(person.pensionSavings)
  const pension =
    savings <= rule("pension_low_max")
      ? savings * rule("pension_low_rate")
      : Math.min(savings, rule("pension_high_max")) * rule("pension_high_rate")

  let housingBonus = 0
  if (person.housingBonus) {
    const { paid, loanYear, firstTenYears } = person.housingBonus
    const threeChildren = (input.children?.count ?? 0) + (input.sharedChildren?.count ?? 0) >= 3
    const max =
      rule("housing_bonus_base") +
      (firstTenYears ? rule("housing_bonus_first_10_years") : 0) +
      (firstTenYears && threeChildren ? rule("housing_bonus_3_children") : 0)
    const marginalRate = brackets(rule, "bracket").find(([upTo]) => taxable <= upTo)![1]
    const rate = loanYear >= 2015 ? rule("housing_bonus_2015_rate") : marginalRate
    housingBonus = Math.min(positive(paid), max) * rate
  }

  return {
    pension,
    longTermSavings:
      Math.min(positive(person.longTermSavings), rule("long_term_max")) * rule("long_term_rate"),
    serviceVouchers:
      Math.min(Math.floor(positive(person.serviceVouchers)), rule("vouchers_max")) *
      rule("vouchers_per_unit"),
    overtime:
      positive(person.overtimeBaseA) * rule("overtime_rate_a") +
      positive(person.overtimeBaseB) * rule("overtime_rate_b"),
    housingBonus,
  }
}

/** Walloon housing cheque, refundable */
function housingCheque(person: PersonInput, taxable: number, input: HouseholdInput, rule: RuleBook) {
  if (!person.housingCheque || taxable > rule("cheque_habitat_max_income")) return 0
  const excess = positive(taxable - rule("cheque_habitat_full_income"))
  const children = (input.children?.count ?? 0) + (input.sharedChildren?.count ?? 0) / 2
  const amount =
    positive(rule("cheque_habitat_base") - excess * rule("cheque_habitat_slope")) +
    children * rule("cheque_habitat_child")
  const due = person.housingCheque.firstTenYears ? amount : amount / 2
  return Math.min(due, positive(person.housingCheque.paid))
}

function computeWithShare(input: HouseholdInput, rule: RuleBook, share: number): HouseholdResult {
  const single = input.people.length === 1
  const people: PersonInput[] = [...input.people]
  const ownWork = people.map((p) => workIncome(p, rule))
  const lower = ownWork[1] < ownWork[0] ? 1 : 0
  const work = ownWork.map((w, i) => (share === 0 ? w : i === lower ? w + share : w - share))

  const taxable = people.map((p, i) =>
    positive(
      work[i] +
        positive(p.otherCadastralIncome) * rule("cadastral_index") * rule("cadastral_increase") +
        positive(p.alimonyReceived) * rule("alimony_received_rate") -
        positive(p.alimonyPaid) * rule("alimony_paid_rate"),
    ),
  )

  // Tax-free amount. Dependants go to the partner with the higher taxable income.
  const childAmount =
    childSupplement(input.children, rule) + childSupplement(input.sharedChildren, rule) / 2
  const hasChildren = childAmount > 0
  const lowIncome = single && hasChildren ? lowIncomeFactor(taxable[0], work[0], rule) : 0
  const familyAmount =
    childAmount +
    (input.dependants66 ?? 0) * rule("dependant_66") +
    (input.otherDependants ?? 0) * rule("dependant_other") +
    (single && hasChildren ? rule("single_parent") : 0) +
    lowIncome * rule("single_parent_low_income")
  const higher = !single && taxable[1] > taxable[0] ? 1 : 0
  const taxFree = people.map(
    (p, i) =>
      rule("exempt_base") +
      (p.severeDisability ? rule("disability") : 0) +
      (i === higher ? familyAmount : 0),
  )

  // Art. 134: what one partner cannot use goes to the other
  const unused = taxFree.map((amount, i) => positive(amount - taxable[i]))
  if (!single) {
    for (const i of [0, 1]) {
      const other = 1 - i
      const moved = Math.min(unused[i], positive(taxable[other] - taxFree[other]))
      taxFree[i] -= moved
      taxFree[other] += moved
      unused[i] -= moved
    }
  }

  // Household expenses are shared in proportion to the taxable income
  const totalTaxable = sum(taxable)
  const weight = taxable.map((t) => (totalTaxable > 0 ? t / totalTaxable : 1 / people.length))
  const childcareCost = Math.min(
    positive(input.childcare?.cost),
    positive(input.childcare?.days) * rule("childcare_day_max"),
  )
  const childcare = hasChildren
    ? childcareCost * (rule("childcare_rate") + lowIncome * rule("childcare_low_income_rate"))
    : 0
  const donated = positive(input.donations)
  const donations =
    donated >= rule("donation_min")
      ? Math.min(donated, totalTaxable * rule("donation_income_share")) * rule("donation_rate")
      : 0

  const results: PersonResult[] = people.map((person, i) => {
    const basicTax = taxOn(taxable[i], brackets(rule, "bracket"))
    const taxFreeCredit = taxOn(Math.min(taxFree[i], taxable[i]), brackets(rule, "exempt_bracket"))
    const due = positive(basicTax - taxFreeCredit)
    const reductions = {
      ...personReductions(person, taxable[i], input, rule),
      childcare: childcare * weight[i],
      donations: donations * weight[i],
    }
    return {
      workIncome: work[i],
      taxableIncome: taxable[i],
      basicTax,
      taxFreeAmount: taxFree[i],
      taxFreeCredit,
      reductions,
      tax: positive(due - sum(Object.values(reductions))),
    }
  })

  const incomeTax = sum(results.map((r) => r.tax))
  // Art. 466: calculated after the reductions, before credits and withheld tax
  const municipalTax = incomeTax * positive(input.municipalRate)

  const childCreditMax =
    rule("child_credit_max") *
    (countChildren(input.children) + countChildren(input.sharedChildren) / 2)
  const refundableCredits = {
    children: Math.min(
      Math.min(sum(unused), childAmount) * rule("exempt_rate_1"),
      childCreditMax,
    ),
    workBonus: sum(
      people.map((p) =>
        Math.min(
          positive(p.workBonusA) * rule("work_bonus_rate_a") +
            positive(p.workBonusB) * rule("work_bonus_rate_b"),
          rule("work_bonus_max"),
        ),
      ),
    ),
    housingCheque: sum(people.map((p, i) => housingCheque(p, taxable[i], input, rule))),
  }

  const totalTax = incomeTax + municipalTax - sum(Object.values(refundableCredits))
  const taxWithheld = sum(people.map((p) => positive(p.taxWithheld)))
  const missing = [
    ...new Set(
      people.flatMap((p) =>
        Object.entries(p.unsupportedIncome ?? {})
          .filter(([, amount]) => (amount ?? 0) > 0)
          .map(([name]) => name),
      ),
    ),
  ]

  return {
    people: results,
    maritalShare: share,
    incomeTax,
    municipalTax,
    refundableCredits,
    totalTax,
    taxWithheld,
    balance: taxWithheld - totalTax,
    complete: missing.length === 0,
    missing,
  }
}

/** Tax of an employee household in Wallonia. The rules come from `rule`, never from this file. */
export function computeHouseholdTax(
  input: HouseholdInput,
  rule: RuleBook = loadRuleBook(input.filingYear),
): HouseholdResult {
  const share = maritalShare(input.people.map((p) => workIncome(p, rule)), input, rule)
  const without = computeWithShare(input, rule, 0)
  if (share === 0) return without
  // The marital quotient is not applied when it raises the tax
  const withShare = computeWithShare(input, rule, share)
  return withShare.totalTax <= without.totalTax ? withShare : without
}
