import Link from "next/link"
import { ArrowLeft } from "lucide-react"

/** Pages that are open without an account, so someone who changes their mind can go back to them */
const OPEN_PAGES = [
  { path: "/results", label: "Retour à mon résultat" },
  { path: "/wizard", label: "Retour à mes réponses" },
  { path: "/import", label: "Retour" },
  { path: "/offres", label: "Retour aux offres" },
]

/** The top of the login and sign-up pages, with the way back to where the person came from */
export function AuthHeader({ redirectTo }: { redirectTo: string }) {
  const { pathname } = new URL(redirectTo, "http://magifin.internal")
  const origin = OPEN_PAGES.find(({ path }) => path === pathname)
  return (
    <header className="border-b border-border/50 px-6 py-4">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
        <Link
          href={origin ? redirectTo : "/"}
          className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {origin?.label ?? "Retour"}
        </Link>
        <Link href="/" className="font-[family-name:var(--font-heading)] text-lg font-bold tracking-tight text-foreground">
          Magifin
        </Link>
      </div>
    </header>
  )
}
