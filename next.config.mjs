/** Same address as lib/supabase/config.ts, the only outside address a page may talk to */
const userDatabase = new URL(process.env.NEXT_PUBLIC_USER_DATABASE_URL ?? "https://zmvdrktysfehovzmqfyb.supabase.co")
const isDevelopment = process.env.NODE_ENV === "development"

/**
 * What a page may load and where it may send data. The inline scripts are those of Next.js.
 * "blob:" is needed to read documents in the browser and to open them in a new tab.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:${isDevelopment ? " 'unsafe-eval'" : ""}`,
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' data: blob: ${userDatabase.origin} ${userDatabase.origin.replace(/^http/, "ws")}${isDevelopment ? " ws:" : ""}`,
  "object-src 'self' blob:",
  "frame-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ")

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  // The assistant is now the help button on every page
  redirects: async () => [{ source: "/dashboard/assistant", destination: "/dashboard", permanent: false }],
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
}

export default nextConfig
