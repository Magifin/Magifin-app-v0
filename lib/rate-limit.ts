/**
 * How many requests one visitor can send to our server in a minute. Far above what a person does by
 * hand, even with several people behind the same connection.
 *
 * The count stays in the memory of the server and nothing is stored. Each server of Vercel counts for
 * itself, so this stops a simple script, not a large attack from many places.
 */
const WINDOW_MS = 60_000
const PER_MINUTE = 300
/** What fills the database, reads a document or sends a request to a partner */
const HEAVY_PER_MINUTE = 40
const HEAVY = ["/api/account", "/api/insurance-requests", "/api/simulations/duplicate", "/api/tax-form", "/api/certificate"]
/** Above this, visitors whose minute is over are forgotten */
const MAX_VISITORS = 5_000

const visits = new Map<string, { count: number; endsAt: number }>()

/** 0 when the request may go on, otherwise the seconds before the next try */
export function secondsToWait(visitor: string, method: string, pathname: string, now = Date.now()): number {
  const isHeavy = method !== "GET" && HEAVY.some((path) => pathname === path || pathname.startsWith(`${path}/`))
  const key = `${isHeavy ? "heavy" : "all"} ${visitor}`

  if (visits.size >= MAX_VISITORS) {
    for (const [other, { endsAt }] of visits) if (endsAt <= now) visits.delete(other)
    if (visits.size >= MAX_VISITORS) visits.clear()
  }

  const known = visits.get(key)
  if (!known || known.endsAt <= now) {
    visits.set(key, { count: 1, endsAt: now + WINDOW_MS })
    return 0
  }
  known.count += 1
  return known.count > (isHeavy ? HEAVY_PER_MINUTE : PER_MINUTE) ? Math.ceil((known.endsAt - now) / 1000) : 0
}
