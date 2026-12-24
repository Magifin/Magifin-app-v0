/** Amounts are yearly, in euros. The numbers are the codes of the tax form. */
export interface PersonInput {
  /** 1250: taxable salary, after social security contributions */
  salary: number
  /** 1258: actual work expenses, used when higher than the standard amount */
  actualWorkExpenses?: number
  /** 1286: tax already withheld */
  taxWithheld?: number
  /** 1028 */
  severeDisability?: boolean
  /** 1106: cadastral income, not indexed, of property other than the own home */
  otherCadastralIncome?: number
  /** 1192 */
  alimonyReceived?: number
  /** 1390 */
  alimonyPaid?: number
  /** 1361 */
  pensionSavings?: number
  /** 1353 and 1358 */
  longTermSavings?: number
  /** 3366: number of vouchers, not euros */
  serviceVouchers?: number
  /** 1233 and 1234: calculation base of the overtime supplement */
  overtimeBaseA?: number
  overtimeBaseB?: number
  /** 1284 and 1360 */
  workBonusA?: number
  workBonusB?: number
  /** 3324 and 3325: Walloon housing cheque, loans from 2016 to 2024 */
  housingCheque?: { paid: number; firstTenYears: boolean }
  /** 3360, 3361, 3370, 3371: Walloon housing bonus */
  housingBonus?: { paid: number; loanYear: number; firstTenYears: boolean }
  /** Income the engine cannot calculate yet. Any amount marks the result as incomplete. */
  unsupportedIncome?: {
    /** 1251 */ holidayPay?: number
    /** 1252 */ arrears?: number
    /** 1308 */ severancePay?: number
    /** 1260 to 1282 */ replacementIncome?: number
    /** 1211 to 1231 */ pensions?: number
    /** 1109 and 1110 */ professionalRent?: number
  }
}

export interface ChildrenInput {
  count: number
  /** Included in count. A child with a severe disability counts as two. */
  severeDisability?: number
  /** Included in count: under 3 on 1 January, without childcare costs claimed */
  underThree?: number
}

export interface HouseholdInput {
  /** 2027 is the income of 2026 */
  filingYear: number
  /** A second person means joint taxation (married or legal cohabitants) */
  people: [PersonInput] | [PersonInput, PersonInput]
  bothAged66?: boolean
  /** 1030, 1031, 1038 */
  children?: ChildrenInput
  /** 1034 to 1036: equal shared custody, half of the advantage */
  sharedChildren?: ChildrenInput
  /** 1027 */
  dependants66?: number
  /** 1032 */
  otherDependants?: number
  /** Childcare: total cost and days of care, all children together */
  childcare?: { cost: number; days: number }
  /** 1394 */
  donations?: number
  /** Rate of the municipality: 0.08 is 8% */
  municipalRate: number
}

export interface PersonResult {
  workIncome: number
  taxableIncome: number
  basicTax: number
  taxFreeAmount: number
  taxFreeCredit: number
  reductions: Record<string, number>
  tax: number
}

export interface HouseholdResult {
  people: PersonResult[]
  maritalShare: number
  incomeTax: number
  municipalTax: number
  refundableCredits: Record<string, number>
  /** Negative when the refundable credits exceed the tax */
  totalTax: number
  taxWithheld: number
  /** Positive: refund. Negative: amount to pay. */
  balance: number
  /** False when some income is left out of the calculation */
  complete: boolean
  missing: string[]
}
