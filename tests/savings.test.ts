import { describe, expect, it } from "vitest"
import { inEurosOfToday, monthlyFor, savingsAfter, savingsByYear } from "@/lib/savings"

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
    const result = savingsAfter({ start, monthly, rate }, years)
    expect(result.paid).toBeCloseTo(paid, 2)
    expect(result.capital).toBeCloseTo(capital, 2)
  })

  it("asks for the monthly payment that just reaches the target", () => {
    expect(monthlyFor(15_000, { start: 3_000, years: 5, rate: 0 })).toBe(200)
    for (const rate of [-0.05, -0.005, 0, 0.005, 0.02, 0.07, 0.1]) {
      for (const years of [1, 7, 40]) {
        const monthly = monthlyFor(25_000, { start: 1_000, years, rate })
        if (monthly === 0) continue // The first amount is enough
        expect(savingsAfter({ start: 1_000, monthly, rate }, years).capital).toBeGreaterThanOrEqual(25_000 - 0.001)
        expect(savingsAfter({ start: 1_000, monthly: monthly - 0.01, rate }, years).capital).toBeLessThan(25_000)
      }
    }
  })

  it("asks nothing when the first amount is enough", () => {
    expect(monthlyFor(3_000, { start: 3_000, years: 5, rate: 0 })).toBe(0)
    expect(monthlyFor(10_500, { start: 10_000, years: 5, rate: 0.02 })).toBe(0)
  })

  it("starts today and ends in the last year", () => {
    const years = savingsByYear({ start: 500, monthly: 10, years: 3, rate: 0.02 })
    expect(years.map(({ year }) => year)).toEqual([0, 1, 2, 3])
    expect(years[0]).toEqual({ year: 0, paid: 500, capital: 500 })
  })

  it("gives the value in euros of today", () => {
    expect(inEurosOfToday(1_000, 0.02, 15)).toBeCloseTo(743.01, 2)
    expect(inEurosOfToday(savingsAfter({ start: 0, monthly: 100, rate: 0.07 }, 15).capital, 0.02, 15)).toBeCloseTo(23_115.54, 2)
  })
})
