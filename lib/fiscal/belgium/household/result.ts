import type { AppliedOptimizations, Saving, Suggestion, TaxResult } from "../types"
import { computeHouseholdTax } from "./compute"
import type { RuleBook } from "./rule-book"
import type { HouseholdInput, PersonInput } from "./types"

function mapPeople(input: HouseholdInput, change: (person: PersonInput) => PersonInput): HouseholdInput {
  return { ...input, people: input.people.map(change) as HouseholdInput["people"] }
}

/** Each advantage, with how to remove it. The order decides who gets an overlap between two of them. */
const ADVANTAGES: { id: string; remove: (input: HouseholdInput) => HouseholdInput }[] = [
  {
    id: "children",
    remove: (i) => ({ ...i, children: undefined, sharedChildren: undefined }),
  },
  {
    id: "dependants",
    remove: (i) => ({ ...i, dependants66: 0, otherDependants: 0 }),
  },
  { id: "childcare", remove: (i) => ({ ...i, childcare: undefined }) },
  {
    id: "housing",
    remove: (i) => mapPeople(i, (p) => ({
        ...p,
        housingCheque: undefined,
        housingBonus: undefined,
        oldHomeLoan: undefined,
        otherHomeLoan: undefined,
      })),
  },
  { id: "pensionSavings", remove: (i) => mapPeople(i, (p) => ({ ...p, pensionSavings: 0 })) },
  { id: "longTermSavings", remove: (i) => mapPeople(i, (p) => ({ ...p, longTermSavings: 0 })) },
  { id: "serviceVouchers", remove: (i) => mapPeople(i, (p) => ({ ...p, serviceVouchers: 0, aleCheques: 0 })) },
  {
    id: "homeWorks",
    remove: (i) =>
      mapPeople(i, (p) => ({ ...p, roofInsulation: 0, listedBuilding: 0, socialRentalWorks: 0 })),
  },
  {
    id: "companyShares",
    remove: (i) =>
      mapPeople(i, (p) => ({
        ...p,
        employerShares: 0,
        startupShares: 0,
        smallStartupShares: 0,
        growthShares: 0,
      })),
  },
  {
    id: "businessLoan",
    remove: (i) =>
      mapPeople(i, (p) => ({
        ...p,
        businessLoanRecent: 0,
        businessLoanOlder: 0,
        businessLoanLost: 0,
      })),
  },
  { id: "donations", remove: (i) => ({ ...i, donations: 0 }) },
  { id: "dividends", remove: (i) => mapPeople(i, (p) => ({ ...p, dividendTaxWithheld: 0 })) },
]

function appliedOptimizations(savings: Saving[]): AppliedOptimizations {
  const amount = (id: string) => savings.find((s) => s.id === id)?.amount ?? 0
  return {
    pensionCredit: amount("pensionSavings"),
    childrenCredit: amount("children"),
    serviceVouchersCredit: amount("serviceVouchers"),
    childcareDeduction: amount("childcare"),
    total: savings.reduce((total, s) => total + s.amount, 0),
  }
}

/** Pension savings below the first ceiling, for each person with income */
function pensionSuggestion(input: HouseholdInput, rule: RuleBook, tax: number): Suggestion | null {
  const max = rule("pension_low_max")
  const missing = input.people.map((p) => Math.max(0, max - (p.pensionSavings ?? 0)))
  let additionalBase = 0
  let best = input
  let bestTax = tax
  missing.forEach((amount, index) => {
    if (amount === 0) return
    const people = best.people.map((p, i) => (i === index ? { ...p, pensionSavings: max } : p))
    const option = { ...best, people: people as HouseholdInput["people"] }
    const optionTax = computeHouseholdTax(option, rule).totalTax
    if (optionTax < bestTax - 1) {
      best = option
      bestTax = optionTax
      additionalBase += amount
    }
  })
  if (additionalBase === 0) return null
  const used = input.people.some((p) => (p.pensionSavings ?? 0) > 0)
  return {
    id: used ? "pension_upgrade" : "pension_unused",
    label: used ? "Épargne pension à compléter" : "Épargne pension non utilisée",
    reason: "Une épargne pension réduit votre impôt.",
    additionalBase,
    maxAmount: max,
    additionalGain: tax - bestTax,
  }
}

/** The household result, with the value of each advantage */
export function buildTaxResult(input: HouseholdInput, rule: RuleBook): TaxResult {
  const full = computeHouseholdTax(input, rule)

  const inputs = [input]
  for (const { remove } of [...ADVANTAGES].reverse()) inputs.push(remove(inputs[inputs.length - 1]))
  // From the situation without any advantage to the real one: the steps add up exactly
  const taxes = inputs.reverse().map((i) => computeHouseholdTax(i, rule).totalTax)
  const savings = ADVANTAGES.map(({ id }, i) => ({ id, amount: taxes[i] - taxes[i + 1] })).filter(
    (s) => Math.abs(s.amount) >= 0.005,
  )

  const taxableIncome = full.people.reduce((total, p) => total + p.taxableIncome, 0)
  const suggestion = pensionSuggestion(input, rule, full.totalTax)
  return {
    taxableIncome,
    baseTax: taxes[0],
    estimatedTax: full.totalTax,
    appliedOptimizations: appliedOptimizations(savings),
    savings,
    suggestions: suggestion ? [suggestion] : [],
    municipalTax: full.municipalTax,
    advanceSurcharge: full.advanceSurcharge,
    socialContribution: full.socialContribution,
    effectiveTaxRate: taxableIncome > 0 ? Math.max(0, full.totalTax) / taxableIncome : 0,
    taxesAlreadyPaid: full.balance + full.totalTax + full.socialContribution,
    refundOrBalance: full.balance,
    missing: full.missing,
  }
}
