import type { HouseholdAmount } from "@/lib/wizard/import"
import type { PersonFieldId } from "@/lib/wizard/person-fields"

/*
 * Which code of the tax form answers which question of Magifin. Form for Wallonia, filed in 2026.
 * Server only: the codes must not reach the browser.
 */

/** Codes of the first person. Those of the partner are 1000 higher. Several codes are added up. */
export const PERSON_CODES: Partial<Record<PersonFieldId, number[]>> = {
  salary: [1250],
  taxWithheld: [1286, 1225],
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
  severeDisability: 1028,
  partnerSevereDisability: 2028,
} as const

/** Payments for a home loan. The form does not give the year of the loan, which the tax depends on. */
export const OWN_HOME_LOAN_CODES = [
  3324, 3325, 3360, 3361, 3370, 3371, 3133, 3138, 3134, 3139, 3150, 3146, 3359, 3355, 3356, 3358, 3350, 3351, 3352,
]
export const OTHER_HOME_LOAN_CODES = [1358]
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
