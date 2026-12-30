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
  /** 3146, 3355 and 3351: loan from 1989 to 2004 for the own and only home. Shares of the payments. */
  oldHomeLoan?: {
    year: number
    interest: number
    capital: number
    insurance: number
    /** The whole loan, not the share of this person */
    originalAmount: number
    /** The amounts come from a tax return, which only has the part of the loan that counts */
    isLimited?: boolean
    /** Dependent children on 1 January after the loan */
    children: number
    /** 3100: share of the cadastral income of the home, not indexed */
    cadastralIncome: number
  }
  /** 1358 and 1353: loan from 1993 to 2023 for another home, federal long-term savings */
  otherHomeLoan?: { year: number; capital: number; insurance: number; originalAmount: number; isLimited?: boolean }
  /** 1358, as in the tax return: a loan for another home next to the one of the own home */
  otherLoanCapital?: number
  /** 1146: interest on a loan for other property. Only deductible until the income of 2024. */
  otherLoanInterest?: number
  /** 3365 */
  aleCheques?: number
  /** 3385 */
  listedBuilding?: number
  /** 3317 */
  roofInsulation?: number
  /** 3395 */
  socialRentalWorks?: number
  /** 1362: shares of the employer, not together with pension savings */
  employerShares?: number
  /** 1318, 1320 and 1334: shares of young companies */
  startupShares?: number
  smallStartupShares?: number
  growthShares?: number
  /** 3384 to 3388: average balance of "coup de pouce" loans, by rate */
  businessLoanRecent?: number
  businessLoanOlder?: number
  /** 3389 */
  businessLoanLost?: number
  /** 1254: paid by the employer for commuting. Public transport is fully exempt. */
  commuting?: { publicTransport?: number; other?: number }
  /** 1242 */
  resultBonus?: number
  /** 1263: casual work in hotels and restaurants, taxed at a fixed rate */
  casualWork?: number
  /** 1262: flexi-job of someone who is not retired, exempt up to a maximum */
  flexiJob?: number
  /** 1273: pay of an athlete under 23, taxed at a low rate up to a maximum */
  youngAthletePay?: number
  /** 1273 from 23 years old, and 1277: athletes, referees and trainers with a higher main income */
  sportPay?: number
  /** Salary taxed abroad and exempt in Belgium, which still raises the rate on other income */
  foreignSalary?: {
    /** Germany, France, Luxembourg and the Netherlands: municipal tax is still due (art. 466bis) */
    neighbour?: number
    other?: number
  }
  /** 1437: tax withheld on dividends that are exempt */
  dividendTaxWithheld?: number
  /** Share dividends without Belgian tax withheld, after foreign tax. Only what is above the exempt part goes in 1444. */
  foreignDividends?: number
  /** 1444: investment income without tax withheld, at the standard rate */
  investmentStandard?: number
  /** 1445 and 1151: at the reduced rate, interest on savings accounts above the exempt part */
  investmentReduced?: number
  /** Gains minus losses of the year on shares, funds and crypto-assets, taxed since income 2026 */
  capitalGains?: number
  /** Tax that the bank withheld on those gains, without counting the exempt part */
  capitalGainsTaxWithheld?: number
  /** 1251: holiday pay received when leaving an employer */
  holidayPay?: number
  /** 1252 */
  arrears?: number
  /** 1308 */
  severancePay?: number
  /** Average tax rate of the last normal working year, for arrears and severance pay */
  previousAverageRate?: number
  /** 1260 */
  unemployment?: number
  /** 1266 */
  sickness?: number
  /** 1269 to 1271, and the company supplement scheme (1281, 1235, 1327) */
  otherReplacement?: number
  /** 1211, 1228 and similar pensions taxed at the normal rates */
  pension?: number
  /** 1109 and 1110: buildings rented to a business */
  businessRent?: { cadastralIncome: number; rent: number }
  /** 1287: special social security contribution already withheld */
  socialContributionWithheld?: number
  /** 1600: gross result of a trade, craft or farm, after the purchase of goods */
  businessProfit?: number
  /** 1632: social contributions, also the voluntary supplementary pension */
  businessContributions?: number
  /** 1606: actual expenses, used when higher than the standard amount */
  businessExpenses?: number
  /** 1650: receipts of a liberal profession */
  professionIncome?: number
  /** 1656 */
  professionContributions?: number
  /** 1657 */
  professionExpenses?: number
  /** 1400: director of a company */
  directorPay?: number
  /** 1405 */
  directorContributions?: number
  /** 1406 */
  directorExpenses?: number
  /** 1407: counts against the surcharge, tax withheld on a salary does not */
  directorTaxWithheld?: number
  /** The pay of the director falls under the social security of employees */
  directorEmployee?: boolean
  /** 1409: special social security contribution withheld on that pay */
  directorContributionWithheld?: number
  /** 1611 and 1669: pay given to the helping partner */
  helperPaid?: number
  /** 1450: pay received as the helping partner */
  helperPay?: number
  /** 1451 */
  helperContributions?: number
  /** 1452 */
  helperExpenses?: number
  /** 1614 and 1662: amount to deduct, not the amount invested */
  investmentDeduction?: number
  /** 1349 and 1350: professional losses of earlier years */
  previousLosses?: number
  /** Gains and compensation with their own rate: 1686 (10%), 1607 (12.5%), 1603 and 1653 (16.5%), 1618 and 1667 (33%) */
  gains10?: number
  gains12?: number
  gains16?: number
  gains33?: number
  /** Set by the engine: the same gains, taxed with the normal scale because that costs less */
  normalGains?: number
  /** 1570, split by quarter */
  advancePayment1?: number
  advancePayment2?: number
  advancePayment3?: number
  advancePayment4?: number
  /** 1759: credit for an increase of own funds, as calculated on its form */
  ownFundsCredit?: number
  /** 1617, 1668, 1411 and 1453: the self-employed work is a secondary activity. For a helper, that of the partner. */
  secondaryActivity?: boolean
  /** 1552: still in the first three years as self-employed */
  starter?: boolean
  /** 1290: permanent position in the public sector, without employment contract */
  publicServant?: boolean
  /** Income the engine cannot calculate yet. Any amount marks the result as incomplete. */
  unsupportedIncome?: {
    foreignIncome?: number
    investmentIncome?: number
    oldHousingLoan?: number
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
  /** 1101: an adult other than close family lives in the household of a single parent */
  otherAdult?: boolean
  /** 1030, 1031, 1038 */
  children?: ChildrenInput
  /** 1034 to 1036: equal shared custody, half of the advantage */
  sharedChildren?: ChildrenInput
  /** 1027 */
  dependants66?: number
  /** 1032 */
  otherDependants?: number
  /** 1384: childcare, total cost and days of care, all children together */
  childcare?: { cost: number; days: number }
  /** 1394 */
  donations?: number
  /** Rate of the municipality: 0.08 is 8% */
  municipalRate: number
}

export interface PersonResult {
  workIncome: number
  /** Taxed with the normal scale */
  taxableIncome: number
  basicTax: number
  taxFreeAmount: number
  taxFreeCredit: number
  reductions: Record<string, number>
  /** Holiday pay, arrears, severance pay, sport and casual work, taxed at their own rate */
  separateTax: number
  tax: number
}

export interface HouseholdResult {
  people: PersonResult[]
  maritalShare: number
  incomeTax: number
  /** On interest and dividends, without municipal tax */
  investmentTax: number
  municipalTax: number
  /** For self-employed people who paid too little in advance. Included in totalTax. */
  advanceSurcharge: number
  refundableCredits: Record<string, number>
  /** Negative when the refundable credits exceed the tax */
  totalTax: number
  /** Special contribution for social security, for the household */
  socialContribution: number
  /** Withheld tax and advance payments */
  taxWithheld: number
  /** Positive: refund. Negative: amount to pay. */
  balance: number
  /** False when some income is left out of the calculation */
  complete: boolean
  missing: string[]
}
