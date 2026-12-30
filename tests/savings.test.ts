import { describe, expect, it } from "vitest"
import { inEurosOfToday, paymentFor, savingsAfter, savingsByYear, yearsInEurosOfToday } from "@/lib/savings"

/** The examples of the product document of 29 December 2026, calculated there on their own */
describe("savings", () => {
  it.each([
    [10_000, 0, 0.07, 15, 10_000, 27_590.32],
    [10_000, 0, 0.1, 15, 10_000, 41_772.48],
    [0, 100, 0.07, 6, 7_200, 8_855.99],
    [0, 100, 0.07, 15, 18_000, 31_110.48],
    [0, 100, 0.1, 15, 18_000, 39_844.4],
    [0, 100, 0, 15, 18_000, 18_000],
    [3_000, 200, 0, 5, 15_000, 15_000],
  ])("%d € and %d € a month at %d for %d years", (start, monthly, rate, years, paid, capital) => {
    const result = savingsAfter({ start, payment: monthly, perYear: 12, rate }, years)
    expect(result.paid).toBeCloseTo(paid, 2)
    expect(result.capital).toBeCloseTo(capital, 2)
  })

  it("asks for the monthly payment that just reaches the target", () => {
    expect(paymentFor(15_000, { start: 3_000, perYear: 12, years: 5, rate: 0 })).toBe(200)
    for (const perYear of [1, 12, 24, 52]) {
      for (const rate of [-0.2, -0.005, 0, 0.005, 0.07, 0.15]) {
        for (const years of [1, 7, 40]) {
          const plan = { start: 1_000, perYear, rate }
          const payment = paymentFor(25_000, { ...plan, years })
          if (payment === 0) continue // The first amount is enough
          expect(savingsAfter({ ...plan, payment }, years).capital).toBeGreaterThanOrEqual(25_000 - 0.001)
          expect(savingsAfter({ ...plan, payment: payment - 0.01 }, years).capital).toBeLessThan(25_000)
        }
      }
    }
  })

  /** Reference cases of the product document v0.10 */
  it.each([
    [20_000, 500, 12, 0.05, 10, 109_759.47],
    [0, 100, 52, 0, 1, 5_200],
    [0, 100, 24, 0, 1, 2_400],
    [10_000, 0, 0, -0.1, 1, 9_000],
    [0, 0, 12, 0, 5, 0],
  ])("%d € and %d € %d times a year at %d for %d years", (start, payment, perYear, rate, years, capital) => {
    expect(savingsAfter({ start, payment, perYear, rate }, years).capital).toBeCloseTo(capital, 2)
  })

  it.each([
    [100_000, 20_000, 0.05, 10, 436.78],
    [10_000, 15_000, 0, 1, 0],
    [1_000, 0, 0, 1, 83.34],
  ])("reaches %d € from %d € at %d in %d years", (target, start, rate, years, payment) => {
    expect(paymentFor(target, { start, perYear: 12, rate, years })).toBe(payment)
  })

  it("adds up the same as one payment after the other", () => {
    for (const perYear of [1, 12, 24, 52]) {
      let capital = 2_000
      for (let period = 0; period < perYear * 6; period++) capital = capital * 1.04 ** (1 / perYear) + 75
      expect(savingsAfter({ start: 2_000, payment: 75, perYear, rate: 0.04 }, 6).capital).toBeCloseTo(capital, 6)
    }
  })

  it("asks nothing when the first amount is enough", () => {
    expect(paymentFor(3_000, { start: 3_000, perYear: 12, years: 5, rate: 0 })).toBe(0)
    expect(paymentFor(10_500, { start: 10_000, perYear: 12, years: 5, rate: 0.02 })).toBe(0)
  })

  it("starts today and ends in the last year", () => {
    const years = savingsByYear({ start: 500, payment: 10, perYear: 12, years: 3, rate: 0.02 })
    expect(years.map(({ year }) => year)).toEqual([0, 1, 2, 3])
    expect(years[0]).toEqual({ year: 0, paid: 500, capital: 500 })
  })

  it("gives the value in euros of today", () => {
    expect(inEurosOfToday(1_000, 0.02, 15)).toBeCloseTo(743.01, 2)
    expect(inEurosOfToday(savingsAfter({ start: 0, payment: 100, perYear: 12, rate: 0.07 }, 15).capital, 0.02, 15)).toBeCloseTo(23_115.54, 2)
  })

  it("shows each year in euros of today", () => {
    const years = savingsByYear({ start: 10_000, payment: 0, perYear: 0, years: 1, rate: 0 })
    const today = yearsInEurosOfToday(years, 0.02)
    expect(today[0].capital).toBe(10_000)
    expect(today[1].capital).toBeCloseTo(9_803.92, 2)
  })
})
