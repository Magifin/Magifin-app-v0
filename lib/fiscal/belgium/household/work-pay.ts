import type { RuleBook } from "./rule-book"
import type { PersonInput } from "./types"

const positive = (value = 0) => Math.max(0, value)

/** The pay of an employee, before the standard or actual expenses */
export function workPay(person: PersonInput, rule: RuleBook) {
  const foreignNeighbour = positive(person.foreignSalary?.neighbour)
  const foreignOther = positive(person.foreignSalary?.other)
  const youngAthlete = Math.min(positive(person.youngAthletePay), rule("sport_young_max"))
  const mainSalary =
    positive(person.salary) +
    foreignNeighbour +
    foreignOther +
    positive(positive(person.resultBonus) - rule("result_bonus_exempt_max")) +
    positive(positive(person.flexiJob) - rule("flexi_job_exempt_max"))
  // Art. 171, 1°, i: only when the other work brings in more than the sport
  const sportPay = positive(person.sportPay)
  const sport = mainSalary > sportPay ? sportPay : 0
  const publicTransport = positive(person.commuting?.publicTransport)
  const other = positive(person.commuting?.other)
  return {
    salaryBeforeCommuting: mainSalary + (sportPay - sport) + (positive(person.youngAthletePay) - youngAthlete),
    commuting: publicTransport + other,
    /** Only without actual expenses */
    commutingExempt: publicTransport + Math.min(other, rule("commuting_exempt_max")),
    holidayPay: positive(person.holidayPay),
    arrears: positive(person.arrears) + positive(person.severancePay),
    youngAthlete,
    sport,
    foreignNeighbour,
    foreignOther,
  }
}

type WorkPay = ReturnType<typeof workPay>

export const totalPay = (pay: WorkPay, exempt: number) =>
  pay.salaryBeforeCommuting + pay.commuting - exempt + pay.holidayPay + pay.arrears + pay.youngAthlete + pay.sport

export const standardOf = (total: number, rule: RuleBook) =>
  Math.min(total * rule("work_expenses_rate"), rule("work_expenses_max"))

/** What an employee gives up with actual expenses: the standard amount, and the exemption of commuting costs */
export function standardWorkExpenses(person: PersonInput, rule: RuleBook) {
  const pay = workPay(person, rule)
  return { standard: standardOf(totalPay(pay, pay.commutingExempt), rule), commutingExempt: pay.commutingExempt }
}
