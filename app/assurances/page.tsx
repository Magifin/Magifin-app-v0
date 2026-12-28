import type { Metadata } from "next"
import { VisitorInsurance } from "@/components/insurance/visitor-insurance"
import { Footer } from "@/components/landing/footer"
import { Header } from "@/components/landing/header"

export const metadata: Metadata = {
  title: "Assurances | Magifin",
  description: "Ce qu'une épargne pension change à votre impôt, et comment demander une offre à notre partenaire.",
}

/** The year in the example has to follow the calendar */
export const revalidate = 3600

/** Someone who is signed in goes to the same page in the personal space: see the middleware */
export default function PublicInsurancePage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-5xl px-4 pt-28 pb-20 sm:px-6">
        <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold text-foreground sm:text-4xl">
          Assurances
        </h1>
        <p className="mt-3 mb-8 text-lg text-muted-foreground">Préparez votre pension et payez moins d&apos;impôt.</p>
        <VisitorInsurance year={new Date().getFullYear()} />
      </main>
      <Footer />
    </div>
  )
}
