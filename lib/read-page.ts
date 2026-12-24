export const PAGE_SIZE = 20
const MAX_PAGE_SIZE = 100

const readCount = (value: string | null, fallback: number) =>
  value !== null && /^\d{1,6}$/.test(value) ? Number(value) : fallback

/** First and last row of the page asked for with `offset` and `limit` */
export function readPage(params: URLSearchParams): { from: number; to: number } {
  const from = readCount(params.get("offset"), 0)
  const size = Math.min(Math.max(readCount(params.get("limit"), PAGE_SIZE), 1), MAX_PAGE_SIZE)
  return { from, to: from + size - 1 }
}
