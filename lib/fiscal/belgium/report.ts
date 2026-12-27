import { FOREIGN_ACCOUNTS } from "@/lib/filing-progress"
import { isFromDocument } from "@/lib/optimisations"
import type { WizardAnswers } from "@/lib/wizard/answers"
import type { RuleBook } from "./household/rule-book"
import type { HouseholdInput } from "./household/types"
import { findOpportunities, type FullOpportunity, type PaymentYear } from "./opportunities"
import type { AccessLevel, AdvantageSummary, GuideState, Opportunity, PensionExample, TaxAnswer } from "./report-types"
import { buildFilingGuide } from "./tax-form/guide"
import type { Saving, TaxResult } from "./types"

/** The advantage that a free account sees in full, by preference */
const FREE_EXAMPLES = ["donations", "childcare", "dividends"]
/** Everyone sees this one in full, also without an account */
const OPEN_TO_ALL = "pension"

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

function summarize(
  savings: Saving[],
  found: FullOpportunity[],
  answers: WizardAnswers,
  { payBefore, filingYear }: PaymentYear,
): AdvantageSummary {
  const [fromDocuments, fromAnswers] = [true, false].map((read) =>
    sum(savings.filter((s) => isFromDocument(s.id, answers) === read).map((s) => s.amount)),
  )
  const part = (when: Opportunity["when"]) => {
    const items = found.filter((item) => item.when === when)
    return { count: items.length, max: sum(items.map((item) => item.max ?? 0)) }
  }
  // The deadline only applies to payments, and those all have a maximum
  const toPay = found.filter((item) => item.when === "later" && item.max !== null)
  return {
    fromDocuments,
    fromAnswers,
    now: { ...part("now"), rate: Math.max(0, ...found.map((item) => item.rate ?? 0)) },
    later: { count: toPay.length, max: part("later").max, payBefore, filingYear },
  }
}

/** For next year, a free account only sees where the insurance partner can help */
const isVisible = (item: FullOpportunity, level: AccessLevel) =>
  level === "paid" ||
  item.id === OPEN_TO_ALL || (level === "free" && (item.when === "now" || !!item.isPartner))

/** What this person may see of each opportunity. The rest never leaves the server. */
function forLevel(found: FullOpportunity[], level: AccessLevel): Opportunity[] {
  const example =
    FREE_EXAMPLES.find((id) => found.some((item) => item.id === id)) ?? found.find((item) => item.when === "now")?.id
  return found.filter((item) => isVisible(item, level)).map(({ id, title, when, isPartner, details }) => ({
    id,
    title,
    when,
    ...(isPartner && { isPartner }),
    ...((level === "paid" || id === example || id === OPEN_TO_ALL) && { details }),
  }))
}

function pensionExampleOf(found: FullOpportunity[], { payBefore, filingYear }: PaymentYear): PensionExample | null {
  const example = found.find((item) => item.id === OPEN_TO_ALL)?.example
  return example ? { payBefore, filingYear, ...example } : null
}

/** A visitor only sees the outcome, not how it is built up */
function resultForLevel(result: TaxResult, level: AccessLevel): TaxResult {
  if (level !== "visitor") return result
  return {
    ...result,
    savings: [],
    appliedOptimizations: {
      pensionCredit: 0,
      childrenCredit: 0,
      serviceVouchersCredit: 0,
      childcareDeduction: 0,
      total: 0,
    },
  }
}

interface ReportInput {
  answers: WizardAnswers
  input: HouseholdInput
  rule: RuleBook
  result: TaxResult
  paymentYear: PaymentYear
  level: AccessLevel
  /** The salary comes from a range, not from an exact amount */
  isApproximate: boolean
}

/** The result and everything around it, limited to the access of this person */
export function buildTaxAnswer({
  answers,
  input,
  rule,
  result,
  paymentYear,
  level,
  isApproximate,
}: ReportInput): TaxAnswer {
  const found = findOpportunities(answers, input, rule, paymentYear)
  const full = buildFilingGuide(answers, input, rule, isApproximate)
  const guide: GuideState = !full
    ? { status: "unavailable" }
    : level === "paid"
      ? full
      : {
          status: "locked",
          lineCount:
            sum(full.sections.map((section) => section.lines.length)) +
            full.manual.filter(({ id }) => id !== FOREIGN_ACCOUNTS).length,
        }
  return {
    result: resultForLevel(result, level),
    report: {
      level,
      summary: summarize(result.savings ?? [], found, answers, paymentYear),
      opportunities: forLevel(found, level),
      pensionExample: pensionExampleOf(found, paymentYear),
      hiddenCount: found.filter((item) => item.when === "later" && !isVisible(item, level)).length,
      guide,
    },
  }
}
