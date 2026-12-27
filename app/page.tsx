"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Header } from "@/components/landing/header"
import { CheckDeclaration } from "@/components/landing/check-declaration"
import { Hero } from "@/components/landing/hero"
import { HowItWorks } from "@/components/landing/how-it-works"
import { ProductEntry } from "@/components/landing/product-entry"
import { Questions } from "@/components/landing/questions"
import { Footer } from "@/components/landing/footer"
import { UnsavedSimulationBanner } from "@/components/unsaved-simulation-banner"
import { MAIN_QUESTIONS } from "@/lib/faq"
import { cn } from "@/lib/utils"
import { useWizard, wizardStore } from "@/lib/wizard-store"

export default function Home() {
  const { state, hasUnsavedChanges } = useWizard()
  const [isHydrated, setIsHydrated] = useState(false)

  // Hydrate wizard state to detect if banner will show
  useEffect(() => {
    wizardStore.hydrate()
    setIsHydrated(true)
  }, [])

  const isBannerVisible = isHydrated && hasUnsavedChanges()

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className={cn("mx-auto max-w-6xl px-4 sm:px-6 lg:px-8", isBannerVisible ? "pt-22" : "pt-16")}>
        <UnsavedSimulationBanner />
      </div>
      <main className={isBannerVisible ? "[&>*:first-child]:pt-0" : ""}>
        <Hero />
        <CheckDeclaration />
        <HowItWorks />
        <ProductEntry />
        <div className="border-t border-border/50 px-6 py-20">
          <div className="mx-auto max-w-3xl">
            <Questions title="Questions fréquentes" items={MAIN_QUESTIONS} />
            <Link
              href="/faq"
              className="mt-6 inline-block font-medium text-primary underline-offset-4 hover:underline"
            >
              Voir toutes les questions
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
