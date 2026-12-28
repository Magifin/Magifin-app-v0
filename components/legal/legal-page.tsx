import type { ReactNode } from "react"
import Link from "next/link"
import { Footer } from "@/components/landing/footer"
import { Header } from "@/components/landing/header"
import { UnsavedSimulationBanner } from "@/components/unsaved-simulation-banner"
import { COMPANY, isComplete, LEGAL_UPDATED } from "@/lib/company"

export interface LegalSection {
  id: string
  title: string
  content: ReactNode
}

interface LegalPageProps {
  title: string
  intro: string
  sections: LegalSection[]
}

/** One legal text: a short summary, the list of its parts, then the parts */
export const LegalPage = ({ title, intro, sections }: LegalPageProps) => (
  <div className="min-h-screen bg-background">
    <Header />
    <main className="mx-auto max-w-5xl px-6 pt-28 pb-20">
      <UnsavedSimulationBanner className="mb-12" />
      <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold text-foreground text-balance sm:text-4xl">
        {title}
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">{intro}</p>
      <p className="mt-4 max-w-2xl text-sm text-muted-foreground">
        Dernière mise à jour : {LEGAL_UPDATED}.
        {!isComplete(COMPANY) &&
          " Version provisoire : Magifin n'est pas encore ouvert au public. Les coordonnées de la société seront ajoutées avant l'ouverture."}
      </p>

      <div className="mt-12 grid gap-12 lg:grid-cols-[14rem_1fr]">
        <nav aria-label="Dans cette page" className="lg:sticky lg:top-24 lg:self-start">
          <ul className="space-y-2.5 text-sm">
            {sections.map(({ id, title: name }) => (
              <li key={id}>
                <a href={`#${id}`} className="text-muted-foreground hover:text-foreground">
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 max-w-2xl space-y-12">
          {sections.map(({ id, title: name, content }) => (
            <section key={id} id={id} className="scroll-mt-24">
              <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-foreground">{name}</h2>
              <div className="mt-3 space-y-4 leading-relaxed text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
                {content}
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
    <Footer />
  </div>
)

interface TextLinkProps {
  href: string
  children: ReactNode
}

const LINK = "font-medium text-primary underline-offset-4 hover:underline"

export const TextLink = ({ href, children }: TextLinkProps) =>
  href.startsWith("/") ? (
    <Link href={href} className={LINK}>
      {children}
    </Link>
  ) : (
    <a href={href} className={LINK} {...(href.startsWith("http") && { target: "_blank", rel: "noopener noreferrer" })}>
      {children}
    </a>
  )

interface FactsProps {
  items: { label: string; value: ReactNode }[]
}

/** Short facts, one per line: a label and what goes with it */
export const Facts = ({ items }: FactsProps) => (
  <dl className="divide-y divide-border border-y border-border">
    {items.map(({ label, value }) => (
      <div key={label} className="grid gap-1 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
        <dt className="font-semibold text-foreground">{label}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
)
