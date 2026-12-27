import Link from "next/link"
import { ArrowLeft } from "lucide-react"

interface BackLinkProps {
  href?: string
  children?: string
}

/** The way back, at the top of the pages of the personal space */
export const BackLink = ({ href = "/dashboard", children = "Retour à mon espace" }: BackLinkProps) => (
  <Link
    href={href}
    className="mb-4 inline-flex max-w-full items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
  >
    <ArrowLeft className="h-4 w-4 shrink-0" />
    <span className="truncate">{children}</span>
  </Link>
)
