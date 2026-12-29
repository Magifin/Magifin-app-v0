import type { UncoveredCase } from "@/lib/coverage"
import type { HouseholdAmount } from "@/lib/wizard/import"
import type { PersonFieldId } from "@/lib/wizard/person-fields"

/*
 * Which code of the tax form answers which question of Magifin. Form for Wallonia, filed in 2026.
 * Server only: the codes must not reach the browser.
 */

/** Codes of the first person. Those of the partner are 1000 higher. Several codes are added up. */
export const PERSON_CODES: Partial<Record<PersonFieldId, number[]>> = {
  salary: [1250],
  taxWithheld: [1286, 1225, 1758],
  socialContributionWithheld: [1287],
  commutingOther: [1254],
  resultBonus: [1242],
  overtimeBaseA: [1233],
  overtimeBaseB: [1234],
  workBonusA: [1284],
  workBonusB: [1360],
  holidayPay: [1251],
  arrears: [1252],
  severancePay: [1308],
  casualWork: [1263],
  flexiJob: [1262],
  sportPay: [1277],
  unemployment: [1260],
  sickness: [1266],
  otherReplacement: [1269, 1270, 1271, 1281, 1235, 1327],
  pension: [1228, 1229, 1211],
  alimonyReceived: [1192],
  dividendTaxWithheld: [1437],
  investmentStandard: [1444],
  investmentReduced: [1445, 1151],
  otherCadastralIncome: [1106],
  businessCadastralIncome: [1109],
  businessRent: [1110],
  pensionSavings: [1361],
  serviceVouchers: [3366],
  actualWorkExpenses: [1258],
  alimonyPaid: [1390],
  longTermSavings: [1353],
  aleCheques: [3365],
  listedBuilding: [3385],
  roofInsulation: [3317],
  socialRentalWorks: [3395],
  employerShares: [1362],
  startupShares: [1318],
  smallStartupShares: [1320],
  growthShares: [1334],
  businessLoanLost: [3389],
  businessProfit: [1600, 1601, 1602, 1604, 1610, 1637],
  businessContributions: [1632],
  businessExpenses: [1606],
  professionIncome: [1650, 1651, 1654, 1661, 1683],
  professionContributions: [1656],
  professionExpenses: [1657],
  directorPay: [1400, 1401],
  directorContributions: [1405],
  directorExpenses: [1406],
  directorTaxWithheld: [1407],
  directorContributionWithheld: [1409],
  helperPaid: [1611, 1669],
  helperContributions: [1451],
  helperExpenses: [1452],
  investmentDeduction: [1614, 1662],
  previousLosses: [1349, 1350],
  ownFundsCredit: [1759],
  gains10: [1686],
  gains12: [1607, 1687],
  gains16: [1603, 1605, 1636, 1653, 1655, 1682, 1690, 1694],
  gains33: [1618, 1667, 1691],
}

/** Asked once for the whole household */
export const HOUSEHOLD_CODES: Partial<Record<HouseholdAmount, { codes: number[]; label: string }>> = {
  children: { codes: [1030], label: "Enfants à charge" },
  childrenDisabled: { codes: [1031], label: "Dont enfants avec un handicap grave" },
  childrenUnderThree: { codes: [1038], label: "Dont enfants de moins de 3 ans, sans frais de garde" },
  sharedChildren: { codes: [1034, 1036], label: "Enfants en garde partagée" },
  sharedChildrenDisabled: { codes: [1035, 1037], label: "Dont enfants avec un handicap grave" },
  sharedChildrenUnderThree: { codes: [1054, 1058], label: "Dont enfants de moins de 3 ans, sans frais de garde" },
  dependants66: { codes: [1027], label: "Parents de 66 ans ou plus à charge" },
  otherDependants: { codes: [1032], label: "Autres personnes à charge" },
  childcareCost: { codes: [1384], label: "Frais de garde d'enfants" },
  donations: { codes: [1394], label: "Dons" },
}

/** Income of a secondary activity: any amount means that the activity is secondary */
export const SECONDARY_ACTIVITY_CODES = [1617, 1668, 1411, 1453]
/** The form only gives the total of the year, the calculation needs each quarter */
export const ADVANCE_PAYMENTS_CODE = 1570
/** Same amount as the pay given by the partner */
export const HELPER_PAY_CODE = 1450

/** Boxes that show a situation Magifin does not calculate yet. See UNCOVERED_CASES. */
export const UNCOVERED_CODES: Partial<Record<UncoveredCase, number[]>> = {
  attributedShare: [1616, 1663],
  copyright: [1117, 1118, 1119, 1123, 1124],
  sport: [1658, 1659, 1688, 1689],
  stopped: [1692, 1693, 1695, 1696, 1697, 1698],
  exceptional: [1402, 1418, 1431, 1652],
  cpti: [1342],
}

/** Boxes to tick */
export const BOX = {
  single: 1001,
  couple: 1002,
  marriedThisYear: 1003,
  widowed: 1010,
  partnerDiedThisYear: 1011,
  separated: 1018,
  /** "Non": no other adult lives with this parent and the children */
  noOtherAdult: 1101,
  publicServant: 1290,
  partnerPublicServant: 2290,
  severeDisability: 1028,
  partnerSevereDisability: 2028,
} as const

/** Exempt part of what the employer paid for commuting. It tells how much of it was public transport. */
export const COMMUTING_EXEMPT_CODE = 1255

/** Payments for the loan of the own home. The form does not give the year of the loan, which the tax depends on. */
export const OWN_HOME_LOAN = {
  /** Interest and capital in one amount, loans from 2005 */
  payments: [3324, 3360, 3370],
  /** Only for a loan of 2015 */
  payments2015: 3360,
  interest: [3146],
  capital: [3355],
  insurance: [3325, 3361, 3371, 3351],
  /** Seldom used: Magifin asks for the amounts of the certificate */
  other: [3133, 3138, 3134, 3139, 3150, 3359, 3356, 3358, 3350, 3352],
}
export const OTHER_HOME_CAPITAL_CODE = 1358
/** Interest on a loan for other property, until the declaration 2025 */
export const OTHER_HOME_INTEREST_CODE = 1146
export const OWN_CADASTRAL_INCOME_CODE = 3100

/** Salary of these countries that is exempt in Belgium still counts for the municipal tax */
export const NEIGHBOURS = /allemagne|france|luxembourg|pays-bas/i

/** Numbers without cents. All other codes, except the boxes, are amounts in euros. */
export const COUNT_CODES = new Set([
  ...Object.entries(HOUSEHOLD_CODES).flatMap(([key, { codes }]) =>
    key === "childcareCost" || key === "donations" ? [] : codes,
  ),
  ...PERSON_CODES.serviceVouchers!.flatMap((code) => [code, code + 1000]),
])
