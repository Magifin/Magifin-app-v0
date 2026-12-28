import Link from "next/link"
import { LEGAL_LINKS } from "@/lib/company"
import { PUBLIC_INSURANCE_URL } from "@/lib/offers"

export function Footer() {
  return (
    <footer className="border-t border-border/50 bg-card px-6 py-16">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="max-w-xs">
            <div className="flex items-center gap-2">
              <span className="font-[family-name:var(--font-heading)] text-xl font-bold tracking-tight text-card-foreground">
                Magifin
              </span>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              {"Estimez votre impôt et vérifiez votre déclaration avant de l'envoyer."}
            </p>
          </div>

          {/* Column 1 — Produits */}
          <div>
            <h4 className="mb-4 text-sm font-semibold text-card-foreground">
              Produits
            </h4>
            <ul className="flex flex-col gap-3">
              <li>
                <Link href="/wizard?new=true" className="text-sm text-muted-foreground hover:text-foreground">
                  Optimisation fiscale
                </Link>
              </li>
              <li>
                <span className="text-sm text-muted-foreground">Finance personnelle (en préparation)</span>
              </li>
              <li>
                <Link href={PUBLIC_INSURANCE_URL} className="text-sm text-muted-foreground hover:text-foreground">
                  Assurances
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2 — Ressources */}
          <div>
            <h4 className="mb-4 text-sm font-semibold text-card-foreground">
              Ressources
            </h4>
            <ul className="flex flex-col gap-3">
              <li>
                <Link href="/#how-it-works" className="text-sm text-muted-foreground hover:text-foreground">
                  Comment ça marche
                </Link>
              </li>
              <li>
                <Link href="/faq" className="text-sm text-muted-foreground hover:text-foreground">
                  FAQ
                </Link>
              </li>
              <li>
                <Link href="/securite" className="text-sm text-muted-foreground hover:text-foreground">
                  Sécurité et données
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3 — Légal */}
          <div>
            <h4 className="mb-4 text-sm font-semibold text-card-foreground">
              Légal
            </h4>
            <ul className="flex flex-col gap-3">
              {LEGAL_LINKS.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} className="text-sm text-muted-foreground hover:text-foreground">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-border/50 pt-8 text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} Magifin. Tous droits réservés.
        </div>
      </div>
    </footer>
  )
}
