import type { Metadata } from "next"
import Link from "next/link"
import { Footer } from "@/components/landing/footer"
import { Header } from "@/components/landing/header"
import { Questions } from "@/components/landing/questions"
import { Button } from "@/components/ui/button"
import { UnsavedSimulationBanner } from "@/components/unsaved-simulation-banner"
import { FAQ } from "@/lib/faq"

export const metadata: Metadata = {
  title: "Questions fréquentes | Magifin",
  description: "Ce que Magifin calcule, ce qui est gratuit, ce que deviennent vos documents et comment remplir votre déclaration.",
}

export default function FaqPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-3xl px-6 pt-28 pb-20">
        <UnsavedSimulationBanner className="mb-12" />
        <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold text-foreground sm:text-4xl">
          Questions fréquentes
        </h1>
        <div className="mt-10 space-y-12">
          {FAQ.map(({ title, items }) => (
            <Questions key={title} title={title} items={items} isPart />
          ))}
        </div>
        <Button size="lg" className="mt-12" asChild>
          <Link href="/wizard?new=true">Estimer mon impôt</Link>
        </Button>
      </main>
      <Footer />
    </div>
  )
}
