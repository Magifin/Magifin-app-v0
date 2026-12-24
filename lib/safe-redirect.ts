export const DEFAULT_REDIRECT = "/dashboard"

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/
const PARSE_BASE = "http://magifin.internal"

/**
 * Returns `value` only when it is an internal app path (single leading "/"),
 * otherwise `fallback`. Rejects absolute URLs, protocol-relative "//host",
 * backslashes, control characters, "javascript:" and anything under /auth.
 */
export function getSafeRedirect(
  value: string | null | undefined,
  fallback: string = DEFAULT_REDIRECT,
): string {
  if (!value) return fallback
  if (!value.startsWith("/") || value.startsWith("//")) return fallback
  if (value.includes("\\") || CONTROL_CHARS.test(value)) return fallback
  if (/javascript:/i.test(value)) return fallback

  let url: URL
  let decodedPath: string
  try {
    url = new URL(value, PARSE_BASE)
    decodedPath = decodeURIComponent(url.pathname)
  } catch {
    return fallback
  }

  if (url.origin !== PARSE_BASE) return fallback
  if (decodedPath.includes("\\") || decodedPath.startsWith("//") || CONTROL_CHARS.test(decodedPath)) {
    return fallback
  }

  const normalizedPath = decodedPath.toLowerCase()
  if (normalizedPath === "/auth" || normalizedPath.startsWith("/auth/")) return fallback

  return `${url.pathname}${url.search}${url.hash}`
}

/** Link between the login and sign-up pages that keeps where the person was going */
export function withRedirect(path: string, redirect: string): string {
  return redirect === DEFAULT_REDIRECT ? path : `${path}?redirect=${encodeURIComponent(redirect)}`
}
