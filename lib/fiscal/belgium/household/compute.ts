import { loadRuleBook, type RuleBook } from "./rule-book"
import {
  ACTIVITIES,
  activityIncome,
  advanceBonus,
  advancePayments,
  advanceSurcharge,
  lowActivityCredit,
  onlySurchargedIncome,
  surchargedActivities,
  surchargedShareOfCredit,
  type ActivityIncome,
} from "./self-employed"
import type {
  ChildrenInput,
  HouseholdInput,
  HouseholdResult,
  PersonInput,
  PersonResult,
} from "./types"
import { standardOf, totalPay, workPay } from "./work-pay"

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

/** Value of a reduction at the highest rates of a person: each part at its own rate, with a minimum */
function atHighestRate(amount: number, taxable: number, rule: RuleBook): number {
  const minimum = rule("old_loan_min_rate")
  let left = amount
  let value = 0
  for (const [from, rate] of brackets(rule, "bracket")
    .map(([, r], i, all) => [i === 0 ? 0 : all[i - 1][0], r])
    .reverse()) {
    const part = Math.min(left, positive(taxable - from) - (amount - left))
    if (part <= 0) continue
    value += part * Math.max(rate, minimum)
    left -= part
  }
  return value + left * minimum
}

/** Part of a loan that counts: only the first part of the amount borrowed gives an advantage */
function countedPart(
  loan: { year: number; originalAmount: number; children?: number; isLimited?: boolean },
  rule: RuleBook,
): number {
  if (loan.isLimited) return 1
  if (loan.originalAmount <= 0) return 0
  return Math.min(1, rule(`loan_part_${loan.year}_${Math.min(loan.children ?? 0, 4)}`) / loan.originalAmount)
}

/** Limits an amount to a share of the professional income */
function workLimit(work: number, first: number, firstRate: number, nextRate: number, max: number): number {
  return Math.min(Math.min(work, first) * firstRate + positive(work - first) * nextRate, max)
}

interface PersonIncome extends ActivityIncome {
  /** Net salary, taxed with the normal scale */
  salary: number
  /** Net income taxed at the average rate of this year, or of the last normal year */
  holidayPay: number
  arrears: number
  /** Net sport income with its own rate */
  youngAthlete: number
  sport: number
  /** Parts of `salary` that are taxed abroad */
  foreignNeighbour: number
  foreignOther: number
  /** Income that gives a tax reduction (art. 147) */
  pension: number
  unemployment: number
  sickness: number
  replacement: number
}

/** Kinds of income taxed with the normal scale. The foreign salaries are parts of `salary`. */
const KINDS = ["salary", ...ACTIVITIES, "pension", "unemployment", "sickness", "replacement"] as const
const SALARY_PARTS = ["foreignNeighbour", "foreignOther"] as const

/** Sets a loss against income, in proportion to each kind. Returns the income left and the loss left. */
function deductLoss(income: PersonIncome, loss: number): { income: PersonIncome; loss: number } {
  const total = workIncome(income)
  const used = Math.min(loss, total)
  if (used <= 0) return { income, loss }
  const kept = 1 - used / total
  const left = { ...income }
  for (const kind of [...KINDS, ...SALARY_PARTS]) left[kind] *= kept
  return { income: left, loss: loss - used }
}

/**
 * Art. 23, 78 and 129: the loss of an activity goes against the other income of that person, then
 * against that of the partner. Losses of earlier years come last.
 */
function householdIncomes(people: readonly PersonInput[], rule: RuleBook): PersonIncome[] {
  const own = people.map((p) => {
    const income = personIncome(p, rule)
    const loss = sum(ACTIVITIES.map((kind) => positive(-income[kind])))
    for (const kind of ACTIVITIES) income[kind] = positive(income[kind])
    return deductLoss(income, loss)
  })
  return own.map(({ income }, i) => {
    const partnerLoss = own[1 - i]?.loss ?? 0
    return deductLoss(deductLoss(income, partnerLoss).income, positive(people[i].previousLosses)).income
  })
}

/** Art. 51: the higher of the standard amount and the actual expenses, spread over all pay */
function personIncome(person: PersonInput, rule: RuleBook): PersonIncome {
  const actual = positive(person.actualWorkExpenses)
  const pay = workPay(person, rule)

  const net = (useActual: boolean) => {
    // The commuting exemption is lost with actual expenses
    const exempt = useActual ? 0 : pay.commutingExempt
    const total = totalPay(pay, exempt)
    const expenses = useActual ? actual : standardOf(total, rule)
    const kept = total > 0 ? positive(1 - expenses / total) : 0
    return {
      salary: (pay.salaryBeforeCommuting + pay.commuting - exempt) * kept,
      holidayPay: pay.holidayPay * kept,
      arrears: pay.arrears * kept,
      youngAthlete: pay.youngAthlete * kept,
      sport: pay.sport * kept,
      foreignNeighbour: pay.foreignNeighbour * kept,
      foreignOther: pay.foreignOther * kept,
    }
  }
  const standard = net(false)
  const withActual = net(true)
  const sumOf = (pay: typeof standard) => pay.salary + pay.holidayPay + pay.arrears + pay.youngAthlete + pay.sport

  return {
    ...(actual > 0 && sumOf(withActual) < sumOf(standard) ? withActual : standard),
    ...activityIncome(person, rule),
    pension: positive(person.pension),
    unemployment: positive(person.unemployment),
    sickness: positive(person.sickness),
    replacement: positive(person.otherReplacement),
  }
}

/** Professional income taxed with the normal scale */
function workIncome(income: PersonIncome): number {
  return sum(KINDS.map((kind) => income[kind]))
}

/**
 * The marital quotient counts as the receiving partner's own income, made up of the same kinds of
 * income as the giving partner's, in the same proportions (administrative commentary 87/22 to 87/24).
 */
function moveShare(incomes: PersonIncome[], from: number, to: number, share: number): PersonIncome[] {
  if (share <= 0) return incomes
  const total = workIncome(incomes[from])
  const moved = structuredClone(incomes)
  for (const kind of [...KINDS, ...SALARY_PARTS]) {
    const amount = (incomes[from][kind] * share) / total
    moved[from][kind] -= amount
    moved[to][kind] += amount
  }
  return moved
}

/** Art. 7 and 13: rent minus standard costs */
function businessRent(person: PersonInput, rule: RuleBook): number {
  if (!person.businessRent) return 0
  const rent = positive(person.businessRent.rent)
  const maxCosts = (positive(person.businessRent.cadastralIncome) * rule("rent_cost_factor") * 2) / 3
  return rent - Math.min(rent * rule("rent_cost_rate"), maxCosts)
}

/** Taxable income of property other than the own home */
function propertyIncome(person: PersonInput, rule: RuleBook): number {
  return (
    positive(person.otherCadastralIncome) * rule("cadastral_index") * rule("cadastral_increase") +
    businessRent(person, rule)
  )
}

/** Art. 14: the interest on a loan for other property comes off this income, first of the borrower, then of the partner */
function taxedProperty(people: PersonInput[], rule: RuleBook): number[] {
  const income = people.map((p) => propertyIncome(p, rule))
  const interest = people.map((p) => positive(p.otherLoanInterest) * rule("other_home_interest_share"))
  const own = income.map((amount, i) => Math.min(amount, interest[i]))
  return income.map((amount, i) => {
    const fromPartner = positive((interest[1 - i] ?? 0) - (own[1 - i] ?? 0))
    return positive(amount - own[i] - fromPartner)
  })
}

/** 1 up to `from`, then down to 0 at `to` */
function decrease(income: number, from: number, to: number): number {
  return Math.min(1, positive((to - income) / (to - from)))
}

/** Art. 146 to 153: reductions for pensions and replacement income */
function replacementReduction(
  income: PersonIncome,
  net: number,
  taxable: number,
  due: number,
  /** Art. 148: a single parent whose children give no more than the amount for two children */
  smallSingleParent: boolean,
  rule: RuleBook,
): number {
  if (net <= 0) return 0
  const part = (amount: number) => Math.min(1, amount / net)
  const extra = decrease(taxable, rule("pension_extra_full"), rule("pension_extra_limit"))
  const third = 1 / 3 + (2 / 3) * decrease(taxable, rule("reduction_full"), rule("reduction_third"))
  const pensionLimit = decrease(taxable, rule("pension_decrease_start"), rule("pension_decrease_end"))
  const unemployment = smallSingleParent
    ? rule("unemployment_single_parent")
    : rule("unemployment_reduction")

  const full = {
    pension: (rule("pension_reduction") * third + rule("pension_extra") * extra) * pensionLimit,
    replacement: rule("replacement_reduction") * third + rule("replacement_extra") * extra,
    sickness: rule("sickness_reduction") * third,
    unemployment:
      unemployment * decrease(taxable, rule("unemployment_full"), rule("unemployment_limit")) +
      rule("unemployment_extra") * extra,
  }
  return sum(
    (Object.keys(full) as (keyof typeof full)[]).map((type) =>
      // Art. 153: never more than the tax on that income
      Math.min(full[type] * part(income[type]), due * part(income[type])),
    ),
  )
}

/**
 * Art. 154: extra reduction for households that live on unemployment benefits, alone or with other
 * pensions and benefits. It takes a share of the tax that is left, for both partners together.
 */
function unemploymentSupplement(incomes: PersonIncome[], net: number, taxLeft: number, rule: RuleBook) {
  const benefits = sum(incomes.map((i) => i.unemployment))
  const replacement = benefits + sum(incomes.map((i) => i.pension + i.sickness + i.replacement))
  if (benefits <= 0 || net - replacement > 0.005) return 0
  const excess =
    replacement === benefits
      ? positive(benefits - rule("unemployment_supplement_max"))
      : positive(replacement - rule("unemployment_supplement_mixed_max")) *
        rule("unemployment_supplement_mixed_excess_rate")
  return positive(taxLeft - excess) * rule("unemployment_supplement_rate")
}

/**
 * Special social security contribution, on the taxable income of the household.
 * People taxed alone and couples taxed together each have their own scale.
 */
function socialContribution(taxable: number, single: boolean, rule: RuleBook): number {
  const scale = single ? "social_single" : "social_couple"
  const step = [5, 4, 3, 2, 1].find((i) => taxable > rule(`${scale}_from_${i}`))
  if (!step) return 0
  const excess = taxable - rule(`${scale}_from_${step}`)
  const amount = rule(`${scale}_base_${step}`) + excess * rule(`${scale}_rate_${step}`)
  return Math.min(amount, rule(`${scale}_base_5`))
}

/**
 * Art. 87 and 88: the partner with the lower income receives part of the other's income, up to 30%
 * of the total. The maximum applies to that 30%, so to the own income and the part received together
 * (commentary 87/8).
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

function personReductions(person: PersonInput, taxable: number, work: number, input: HouseholdInput, rule: RuleBook) {
  /** Walloon advantage of a home loan, which also uses up the federal long-term maximum */
  let homeLoanBase = 0
  const old = person.oldHomeLoan
  if (old) {
    // Art. 145/42: capital and loan insurance
    homeLoanBase = Math.min(
      (old.capital + old.insurance) * countedPart(old, rule),
      workLimit(
        work,
        rule("old_loan_first"),
        rule("old_loan_first_rate"),
        rule("old_loan_next_rate"),
        rule("old_loan_max"),
      ),
    )
  }
  const oldHomeLoan = atHighestRate(homeLoanBase, taxable, rule)

  const savings = positive(person.pensionSavings)
  const pension =
    savings <= rule("pension_low_max")
      ? savings * rule("pension_low_rate")
      : Math.min(savings, rule("pension_high_max")) * rule("pension_high_rate")

  // Art. 145/6: the maximum also depends on the professional income
  const longTermMax = workLimit(
    work,
    rule("long_term_first"),
    rule("long_term_first_rate"),
    rule("long_term_next_rate"),
    rule("long_term_max"),
  )

  let housingBonus = 0
  if (person.housingBonus) {
    const { paid, loanYear, firstTenYears } = person.housingBonus
    const threeChildren = (input.children?.count ?? 0) + (input.sharedChildren?.count ?? 0) >= 3
    const max =
      rule("housing_bonus_base") +
      (firstTenYears ? rule("housing_bonus_first_10_years") : 0) +
      (firstTenYears && threeChildren ? rule("housing_bonus_3_children") : 0)
    const counted = Math.min(positive(paid), max)
    housingBonus =
      loanYear >= 2015
        ? counted * rule("housing_bonus_2015_rate")
        : atHighestRate(counted, taxable, rule)
    homeLoanBase += Math.min(counted, rule("housing_bonus_base"))
  }

  const other = person.otherHomeLoan
  const longTerm =
    positive(person.longTermSavings) +
    positive(person.otherLoanCapital) +
    (other ? (other.capital + other.insurance) * countedPart(other, rule) : 0)

  // The vouchers and ALE cheques share one maximum
  const vouchers = Math.min(Math.floor(positive(person.serviceVouchers)), rule("vouchers_max"))
  const aleCheques = Math.min(
    positive(person.aleCheques),
    positive(rule("ale_vouchers_max") - vouchers * rule("voucher_price")),
  )

  const employerShares =
    Math.min(positive(person.employerShares), rule("employer_shares_max")) * rule("employer_shares_rate")

  // The three kinds of shares have one maximum together: the highest rate is counted first
  let sharesLeft = rule("startup_max")
  const youngCompanies = sum(
    (
      [
        [person.smallStartupShares, "startup_small_rate"],
        [person.startupShares, "startup_rate"],
        [person.growthShares, "growth_rate"],
      ] as const
    ).map(([amount, rate]) => {
      const counted = Math.min(positive(amount), sharesLeft)
      sharesLeft -= counted
      return counted * rule(rate)
    }),
  )

  return {
    pension,
    // Not together with pension savings: the higher of the two counts
    employerShares: positive(employerShares - pension),
    youngCompanies,
    longTermSavings: Math.min(longTerm, positive(longTermMax - homeLoanBase)) * rule("long_term_rate"),
    serviceVouchers: vouchers * rule("vouchers_per_unit"),
    aleCheques: aleCheques * rule("ale_rate"),
    listedBuilding:
      Math.min(
        positive(person.listedBuilding) * rule("listed_building_share"),
        rule("listed_building_max"),
      ) * rule("listed_building_rate"),
    oldHomeLoan,
    overtime:
      positive(person.overtimeBaseA) * rule("overtime_rate_a") +
      positive(person.overtimeBaseB) * rule("overtime_rate_b"),
    housingBonus,
  }
}

/** Art. 145/43 and 145/44: interest on loans from before 2005, for the household */
function oldLoanInterest(
  people: PersonInput[],
  property: number,
  taxable: number[],
  weight: number[],
  rule: RuleBook,
): number[] {
  const interest = sum(people.map((p) => p.oldHomeLoan?.interest ?? 0))
  if (interest <= 0) return people.map(() => 0)
  const againstProperty = Math.min(interest, property)
  const againstOwnHome = Math.min(
    interest - againstProperty,
    sum(people.map((p) => p.oldHomeLoan?.cadastralIncome ?? 0)) * rule("cadastral_index"),
  )
  return people.map(
    (_, i) =>
      atHighestRate(againstProperty * weight[i], taxable[i], rule) +
      againstOwnHome * weight[i] * rule("old_loan_interest_rate"),
  )
}

/** A maximum per home, shared by the partners in proportion to what each one paid */
function perHome(amounts: number[], rate: number, max: number): number[] {
  const total = sum(amounts) * rate
  return amounts.map((amount) => amount * rate * (total > max ? max / total : 1))
}

/** Walloon loan to a small company ("coup de pouce"), refundable */
function businessLoan(person: PersonInput, rule: RuleBook): number {
  const max = rule("business_loan_max")
  const recent = Math.min(positive(person.businessLoanRecent), max)
  const older = Math.min(positive(person.businessLoanOlder), max - recent)
  return (
    recent * rule("business_loan_rate_first") +
    older * rule("business_loan_rate_next") +
    Math.min(positive(person.businessLoanLost), max) * rule("business_loan_loss_rate")
  )
}

/** Walloon housing cheque: a reduction first, and refundable for the part above the tax */
function housingCheque(person: PersonInput, taxable: number, children: number, rule: RuleBook) {
  if (!person.housingCheque || taxable > rule("cheque_habitat_max_income")) return 0
  const excess = positive(taxable - rule("cheque_habitat_full_income"))
  const amount =
    positive(rule("cheque_habitat_base") - excess * rule("cheque_habitat_slope")) +
    children * rule("cheque_habitat_child")
  const due = person.housingCheque.firstTenYears ? amount : amount / 2
  return Math.min(due, positive(person.housingCheque.paid))
}

/** Per person. The supplement for a child is granted once, to the partner for whom it is worth more */
function housingCheques(people: PersonInput[], taxable: number[], input: HouseholdInput, rule: RuleBook): number[] {
  const children = (input.children?.count ?? 0) + (input.sharedChildren?.count ?? 0) / 2
  return people
    .map((_, receiver) => people.map((p, i) => housingCheque(p, taxable[i], i === receiver ? children : 0, rule)))
    .reduce((best, option) => (sum(option) > sum(best) ? option : best))
}

/**
 * Art. 157 to 168 and 175 to 177. The surcharge is on the tax of the self-employed income alone,
 * and never on more than the tax that is really due on it.
 */
function advances(
  input: HouseholdInput,
  rule: RuleBook,
  actual: { taxes: number[]; incomeTax: number },
  /** Refundable credits per person: on the income with a surcharge, and in total */
  credits: { surcharged: number[]; total: number },
): { surcharge: number; bonus: number } {
  const people: PersonInput[] = [...input.people]
  const payments = people.map(advancePayments)
  const withheld = people.map((p) => positive(p.directorTaxWithheld))
  const alone = onlySurchargedIncome(input, rule)
  let used = people.map(() => [0, 0, 0, 0])
  let surcharge = 0
  if (sum(householdIncomes(alone.people, rule).map(workIncome)) > 0) {
    const taxes = surchargedTaxes(alone, rule)
    const base = sum(taxes) > sum(actual.taxes) ? actual.taxes : taxes
    const results = base.map((tax, i) => advanceSurcharge(tax, withheld[i] + credits.surcharged[i], payments[i], rule))
    surcharge = sum(results.map((result) => result.surcharge))
    used = results.map((result) => result.used)
  }
  const together = (quarters: number[][]) => [0, 1, 2, 3].map((q) => sum(quarters.map((person) => person[q])))
  return {
    surcharge,
    bonus: advanceBonus(
      actual.incomeTax,
      sum(withheld) + sum(people.map((p) => positive(p.taxWithheld))) + credits.total,
      together(payments),
      together(used),
      rule,
    ),
  }
}

/** Tax per person on self-employed income alone. The marital quotient counts with the giving partner (157/13.1). */
function surchargedTaxes(input: HouseholdInput, rule: RuleBook): number[] {
  const incomes = householdIncomes(input.people, rule).map(workIncome)
  const share = maritalShare(incomes, input, rule)
  const taxes = computeWithShare(input, rule, share, false).people.map((p) => p.tax)
  return moveToGiver(taxes, incomes, share)
}

function moveToGiver(taxes: number[], incomes: number[], share: number): number[] {
  if (share <= 0) return taxes
  const receiver = incomes[1] < incomes[0] ? 1 : 0
  const moved = (taxes[receiver] * share) / (incomes[receiver] + share)
  return taxes.map((tax, i) => (i === receiver ? tax - moved : tax + moved))
}

function computeWithShare(
  input: HouseholdInput,
  rule: RuleBook,
  share: number,
  withAdvances = true,
): HouseholdResult {
  const single = input.people.length === 1
  const people: PersonInput[] = [...input.people]
  const ownIncomes = householdIncomes(people, rule)
  const lower = !single && workIncome(ownIncomes[1]) < workIncome(ownIncomes[0]) ? 1 : 0
  const incomes = moveShare(ownIncomes, 1 - lower, lower, share)
  const work = incomes.map(workIncome)

  const property = taxedProperty(people, rule)
  const netIncome = people.map(
    (p, i) =>
      work[i] +
      property[i] +
      positive(p.alimonyReceived) * rule("alimony_received_rate"),
  )
  const taxable = people.map((p, i) =>
    positive(netIncome[i] - positive(p.alimonyPaid) * rule("alimony_paid_rate")),
  )

  // Tax-free amount. Dependants go to the partner with the higher taxable income.
  const childAmount =
    childSupplement(input.children, rule) + childSupplement(input.sharedChildren, rule) / 2
  const hasChildren = childAmount > 0
  const lowIncome =
    single && hasChildren && !input.otherAdult ? lowIncomeFactor(taxable[0], work[0], rule) : 0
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

  const interest = oldLoanInterest(people, sum(property), taxable, weight, rule)
  const roof = perHome(
    people.map((p) => positive(p.roofInsulation)),
    rule("roof_insulation_rate"),
    rule("roof_insulation_max"),
  )
  const socialRental = perHome(
    people.map((p) => positive(p.socialRentalWorks)),
    rule("social_rental_rate"),
    rule("social_rental_max"),
  )

  const taxDue = people.map((_, i) => {
    const basicTax = taxOn(taxable[i], brackets(rule, "bracket"))
    const taxFreeCredit = taxOn(Math.min(taxFree[i], taxable[i]), brackets(rule, "exempt_bracket"))
    const due = positive(basicTax - taxFreeCredit)
    const smallSingleParent =
      single && hasChildren && !input.otherAdult && childAmount <= rule("child_2")
    const reduction = replacementReduction(incomes[i], netIncome[i], taxable[i], due, smallSingleParent, rule)
    return { basicTax, taxFreeCredit, due, reduction, left: positive(due - reduction) }
  })
  const taxLeft = sum(taxDue.map((t) => t.left))
  const supplement = unemploymentSupplement(incomes, sum(netIncome), taxLeft, rule)

  const cheques = housingCheques(people, taxable, input, rule)
  let refundedCheques = 0
  let municipalBase = 0
  const results: PersonResult[] = people.map((person, i) => {
    const { basicTax, taxFreeCredit, due, reduction, left } = taxDue[i]
    const income = incomes[i]
    const replacementIncome = reduction + (taxLeft > 0 ? (supplement * left) / taxLeft : 0)
    // Art. 155: exempt income raises the rate, then its share of the tax is taken off
    const foreignTax = (amount: number) =>
      netIncome[i] > 0
        ? positive(due - replacementIncome) * Math.min(1, amount / netIncome[i])
        : 0
    const foreignNeighbour = foreignTax(income.foreignNeighbour)
    const reductions = {
      replacementIncome,
      foreignSalary: foreignNeighbour + foreignTax(income.foreignOther),
      ...personReductions(person, taxable[i], work[i], input, rule),
      childcare: childcare * weight[i],
      donations: donations * weight[i],
      oldLoanInterest: interest[i],
      roofInsulation: roof[i],
      socialRentalWorks: socialRental[i],
    }
    // Art. 171, 5 and 6
    const averageRate = taxable[i] > 0 ? due / taxable[i] : 0
    const separateTax =
      income.holidayPay * averageRate +
      income.arrears * (person.previousAverageRate ?? averageRate) +
      income.youngAthlete * rule("sport_young_rate") +
      income.sport * rule("sport_rate") +
      positive(person.casualWork) * rule("casual_work_rate") +
      positive(person.gains10) * rule("rate_separate_10") +
      positive(person.gains12) * rule("rate_separate_12") +
      positive(person.gains16) * rule("rate_separate_16") +
      positive(person.gains33) * rule("rate_separate_33")
    // Art. 145/46ter, § 5: only what is left above the tax is paid out. So the cheque lowers the municipal tax too.
    const housingCheque = Math.min(cheques[i], positive(due - sum(Object.values(reductions))))
    refundedCheques += cheques[i] - housingCheque
    const reduced = sum(Object.values(reductions)) + housingCheque
    const tax = positive(due - reduced) + separateTax
    municipalBase += positive(due - reduced + foreignNeighbour) + separateTax
    return {
      workIncome: work[i],
      taxableIncome: taxable[i],
      basicTax,
      taxFreeAmount: taxFree[i],
      taxFreeCredit,
      reductions: { ...reductions, housingCheque },
      separateTax,
      tax,
    }
  })

  const incomeTax = sum(results.map((r) => r.tax))

  // Part of each person's tax that comes from self-employed income, without starters
  const surcharged = surchargedActivities(rule)
  const actualTaxes = results.map((r, i) =>
    netIncome[i] > 0 && !people[i].starter
      ? ((r.tax - r.separateTax) * sum(surcharged.map((kind) => incomes[i][kind]))) / netIncome[i]
      : 0,
  )
  // Calculated per person, before the marital quotient
  const publicSalaries = people.map((p, i) => (p.publicServant ? ownIncomes[i].salary : 0))
  const lowActivity = people.map((p, i) =>
    lowActivityCredit(
      {
        activity: ownIncomes[i],
        publicSalary: publicSalaries[i],
        work: workIncome(ownIncomes[i]),
        total: netIncome[i] - work[i] + workIncome(ownIncomes[i]),
      },
      p.secondaryActivity === true,
      rule,
    ),
  )
  const ownFunds = people.map((p) => Math.min(positive(p.ownFundsCredit), rule("own_funds_credit_max")))
  const { surcharge, bonus } = withAdvances
    ? advances(
        input,
        rule,
        { taxes: moveToGiver(actualTaxes, ownIncomes.map(workIncome), share), incomeTax },
        {
          surcharged: lowActivity.map(
            (credit, i) => credit * surchargedShareOfCredit(ownIncomes[i], publicSalaries[i], rule) + ownFunds[i],
          ),
          total: sum(lowActivity) + sum(ownFunds),
        },
      )
    : { surcharge: 0, bonus: 0 }
  // Art. 466: calculated after the reductions, before credits and withheld tax
  const municipalTax = municipalBase * positive(input.municipalRate)
  const investmentTax = sum(
    people.map(
      (p) =>
        (positive(p.investmentStandard) + taxableForeignDividends(p, rule)) * rule("investment_rate_standard") +
        positive(p.investmentReduced) * rule("investment_rate_reduced"),
    ),
  )

  // Each person has their own exempt part. What the bank withheld too much is paid back.
  const capitalGains = people.map((p) => {
    const gains = positive(p.capitalGains)
    const tax = positive(gains - rule("capital_gain_exempt_max")) * rule("capital_gain_rate")
    // Without the gain, or before the tax existed, the withheld amount cannot be checked. No gain at all is an
    // answer too: with more losses than gains, everything comes back.
    const counted = p.capitalGains !== undefined && rule("capital_gain_rate") > 0
    return tax - (counted ? positive(p.capitalGainsTaxWithheld) : 0)
  })
  const capitalGainsTax = sum(capitalGains.map(positive))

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
    housingCheque: refundedCheques,
    businessLoan: sum(people.map((p) => businessLoan(p, rule))),
    advanceBonus: bonus,
    ownFunds: sum(ownFunds),
    lowActivity: sum(lowActivity),
    capitalGains: sum(capitalGains.map((difference) => positive(-difference))),
    dividends: sum(
      people.map((p) =>
        Math.min(
          positive(p.dividendTaxWithheld),
          rule("dividend_exempt_max") * rule("dividend_withholding_rate"),
        ),
      ),
    ),
  }

  const totalTax =
    incomeTax + municipalTax + surcharge + investmentTax + capitalGainsTax - sum(Object.values(refundableCredits))
  const taxWithheld = sum(
    people.map((p) => positive(p.taxWithheld) + positive(p.directorTaxWithheld) + sum(advancePayments(p))),
  )
  // Law of 30 March 1994, art. 106: people under the social security of employees, also while they receive its
  // unemployment, sickness or other benefits. Tax-Calc adds nothing for a pension.
  // A self-employed person is insured for sickness under their own social security, which is outside this contribution:
  // https://www.ucm.be/documents/je-gere-mon-activite/note-dinfo-cotisation-speciale-pour-la-securite-sociale
  const isSelfEmployed = (p: PersonInput) =>
    [p.businessProfit, p.professionIncome, p.helperPay].some((income) => positive(income) > 0) ||
    (!p.directorEmployee && positive(p.directorPay) > 0)
  const isUnderEmployeeSecurity = (p: PersonInput) =>
    p.salary > 0 ||
    positive(p.unemployment) > 0 ||
    (positive(p.sickness) > 0 && !isSelfEmployed(p)) ||
    positive(p.otherReplacement) > 0 ||
    (Boolean(p.directorEmployee) && positive(p.directorPay) > 0)
  const contribution = people.some(isUnderEmployeeSecurity) ? socialContribution(totalTaxable, single, rule) : 0
  const contributionWithheld = sum(
    people.map((p) => positive(p.socialContributionWithheld) + positive(p.directorContributionWithheld)),
  )

  const missing = new Set(
    people.flatMap((p) =>
      Object.entries(p.unsupportedIncome ?? {})
        .filter(([, amount]) => (amount ?? 0) > 0)
        .map(([name]) => name),
    ),
  )
  if (people.some((p, i) => incomes[i].arrears > 0 && p.previousAverageRate === undefined)) {
    missing.add("previousAverageRate")
  }
  if (
    rule("capital_gain_rate") > 0 &&
    people.some((p) => positive(p.capitalGainsTaxWithheld) > 0 && p.capitalGains === undefined)
  ) {
    missing.add("capitalGains")
  }

  return {
    people: results,
    maritalShare: share,
    incomeTax,
    investmentTax: investmentTax + capitalGainsTax,
    municipalTax,
    advanceSurcharge: surcharge,
    refundableCredits,
    totalTax,
    socialContribution: contribution,
    taxWithheld,
    balance: taxWithheld + contributionWithheld - totalTax - contribution,
    complete: missing.size === 0,
    missing: [...missing],
  }
}

/** The gains of a self-employed person, added to the activity they belong to */
function withNormalGains(p: PersonInput): Partial<PersonInput> {
  const gains = positive(p.gains10) + positive(p.gains12) + positive(p.gains16) + positive(p.gains33)
  if (gains === 0) return {}
  return { gains10: 0, gains12: 0, gains16: 0, gains33: 0, normalGains: gains }
}

/** Art. 171: income with its own rate is taxed normally when that costs less */
function withNormalTaxation(input: HouseholdInput): HouseholdInput {
  const people = input.people.map((p) => ({
    ...p,
    salary:
      p.salary +
      positive(p.holidayPay) +
      positive(p.arrears) +
      positive(p.severancePay) +
      positive(p.youngAthletePay) +
      positive(p.sportPay),
    holidayPay: 0,
    arrears: 0,
    severancePay: 0,
    youngAthletePay: 0,
    sportPay: 0,
    ...withNormalGains(p),
  })) as HouseholdInput["people"]
  return { ...input, people }
}

/** Tax of a household in Wallonia, for employees, self-employed people and pensioners. The rules come from `rule`, never from this file. */
/** The exempt part counts once for each person: first for the dividends on which a Belgian bank withheld tax */
export function taxableForeignDividends(p: PersonInput, rule: RuleBook): number {
  const used = positive(p.dividendTaxWithheld) / rule("dividend_withholding_rate")
  return positive(positive(p.foreignDividends) - positive(rule("dividend_exempt_max") - used))
}

export function computeHouseholdTax(
  input: HouseholdInput,
  rule: RuleBook = loadRuleBook(input.filingYear),
): HouseholdResult {
  const results = [input, withNormalTaxation(input)].flatMap((option) => {
    const share = maritalShare(
      householdIncomes(option.people, rule).map(workIncome),
      option,
      rule,
    )
    // The marital quotient is not applied when it raises the tax
    return share > 0
      ? [computeWithShare(option, rule, share), computeWithShare(option, rule, 0)]
      : [computeWithShare(option, rule, 0)]
  })
  const best = results.reduce((a, b) => (b.totalTax < a.totalTax ? b : a))
  // A rate that is still unknown must stay visible, whichever option is the cheapest
  const missing = [...new Set([...best.missing, ...results[0].missing])]
  return { ...best, missing, complete: missing.length === 0 }
}
