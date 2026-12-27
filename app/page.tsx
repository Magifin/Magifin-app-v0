"use client"

import { useState, useEffect } from "react"
import { Header } from "@/components/landing/header"
import { CheckDeclaration } from "@/components/landing/check-declaration"
import { Hero } from "@/components/landing/hero"
import { HowItWorks } from "@/components/landing/how-it-works"
import { ProductEntry } from "@/components/landing/product-entry"
import { Questions } from "@/components/landing/questions"
import { Footer } from "@/components/landing/footer"
import { UnsavedSimulationBanner } from "@/components/unsaved-simulation-banner"
import { useWizard, wizardStore } from "@/lib/wizard-store"

const QUESTIONS = [
  {
    question: "Est-ce vraiment gratuit ?",
    answer:
      "Oui. Le questionnaire, la lecture de vos documents fiscaux et votre résultat sont gratuits. Vous payez seulement si vous voulez le guide complet pour remplir votre déclaration.",
  },
  {
    question: "Que devient mon PDF ?",
    answer:
      "La lecture se fait sur votre appareil. Seuls les montants et les cases cochées sont envoyés à Magifin, sans votre nom ni votre numéro national. Avec un compte, le PDF est aussi gardé dans votre espace privé. Sans compte, il reste sur votre appareil, 24 heures au maximum, et rejoint votre espace si vous en créez un.",
  },
  {
    question: "Magifin envoie-t-il ma déclaration ?",
    answer:
      "Non. Vous l'envoyez vous-même dans MyMinfin, le site officiel du SPF Finances. Magifin vous aide à la vérifier et à la compléter.",
  },
  {
    question: "Le résultat est-il garanti ?",
    answer:
      "Non, c'est une estimation basée sur vos réponses. Le montant définitif est celui de votre avertissement-extrait de rôle.",
  },
]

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
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-16">
        <UnsavedSimulationBanner />
      </div>
      <main className={isBannerVisible ? "[&>*:first-child]:pt-0" : ""}>
        <Hero />
        <CheckDeclaration />
        <HowItWorks />
        <ProductEntry />
        <div className="border-t border-border/50 px-6 py-20">
          <div className="mx-auto max-w-3xl">
            <Questions title="Questions fréquentes" items={QUESTIONS} />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
