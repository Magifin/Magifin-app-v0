/** What a bank normally withholds. A test compares it with the tax rules of every year. */
export const DIVIDEND_TAX_RATE = 0.3

const toCents = (amount: number) => Math.round(amount * 100) / 100

/** The tax behind dividends as they arrived on the account */
export const taxOnReceivedDividends = (received: number) =>
  toCents((received * DIVIDEND_TAX_RATE) / (1 - DIVIDEND_TAX_RATE))

export const receivedFromDividendTax = (tax: number) => toCents((tax * (1 - DIVIDEND_TAX_RATE)) / DIVIDEND_TAX_RATE)
