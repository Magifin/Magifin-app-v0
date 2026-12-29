import type { TaxResult } from "./types"

/** What someone may see: without an account, with a free account, or with this declaration paid */
export type AccessLevel = "visitor" | "free" | "paid"

export interface OpportunityDetails {
  /** In words: "+249,90 €" or an example */
  gain: string
  why: string
  /** The minimum, the maximum and who can have it */
  conditions: string
  todo: string
  proof: string
  /** Question where the amount is filled in */
  stepId?: string
  /** The card to open there, when the question has several */
  topicId?: string
}

/** An advantage that the answers do not use yet */
export interface Opportunity {
  id: string
  title: string
  /** "now": the money may already be spent. "later": a payment before the end of the year. */
  when: "now" | "later"
  /** The insurance partner can help with this one. Free accounts see this too, without the amounts. */
  isPartner?: boolean
  /** Missing when the person has no access to it. The server never sends it in that case. */
  details?: OpportunityDetails
}

/** What pension savings would bring this household. Between two options, the gain grows in a straight line. */
export interface PensionExample {
  payBefore: number
  filingYear: number
  /** How many people of the household would pay the amount */
  people: number
  /** A part is already paid in the year that counts */
  isTopUp: boolean
  /** Paid in an earlier year, as the declaration says. It has to be paid again every year. */
  before: {
    paidIn: number
    /** The highest amount of the two, for a couple */
    perPerson: number
    /** It was at least the maximum of that year */
    isMax: boolean
  } | null
  /** The incomes of this year are used, as long as those of the year that counts are not known. Null for the general rule. */
  incomeYear: number | null
  /** The two rules of this year, for each person: up to `low` at `lowRate`, or up to `high` at `highRate` on everything */
  limits: { low: number; lowRate: number; high: number; highRate: number }
  options: {
    perPerson: number
    /** For the whole household, on top of what is already paid this year */
    paid: number
    gain: number
  }[]
}

export interface AdvantageSummary {
  /** Value of the advantages read from a tax return */
  fromDocuments: number
  /** Value of the advantages the person filled in */
  fromAnswers: number
  /** Not used yet. The maximum only counts advantages with a legal ceiling. */
  now: {
    count: number
    max: number
    /** The highest part of an expense that comes back, for advantages without a ceiling in euros. 0 when there is none. */
    rate: number
  }
  later: { count: number; max: number; payBefore: number; filingYear: number }
}

export interface GuideLine {
  /** With the check digits, as printed: "1250-11" */
  leftCode: string
  /** Second column of a couple. Null when the form has one column. */
  rightCode: string | null
  rubric: string
  label: string
  /** Amounts are written the way the form asks: "45.000,00" */
  you: string | null
  partner: string | null
  note?: string
}

export interface GuideSection {
  part: number
  page: number
  /** Roman number of the "cadre" */
  frame: string
  title: string
  lines: GuideLine[]
}

/** Something Magifin cannot fill in, with its place on the form when there is one */
export interface ManualPart {
  id: string
  text: string
  part?: number
  page?: number
}

export interface FilingGuide {
  status: "ready"
  filingYear: number
  isCouple: boolean
  sections: GuideSection[]
  manual: ManualPart[]
}

export type GuideState =
  | FilingGuide
  /** Only how many lines are ready, without the one about accounts abroad */
  | { status: "locked"; lineCount: number }
  /** The form of this year is not published, or not checked */
  | { status: "unavailable" }

export interface TaxReport {
  level: AccessLevel
  /** The declarations this account has paid for, added when the access is checked */
  unlockedYears?: number[]
  summary: AdvantageSummary
  opportunities: Opportunity[]
  /** Everyone sees this one in full. Null when it brings this household nothing. */
  pensionExample: PensionExample | null
  /** Ideas for next year that this person cannot see, not even by name */
  hiddenCount: number
  guide: GuideState
}

export interface TaxAnswer {
  result: TaxResult
  report: TaxReport
}
