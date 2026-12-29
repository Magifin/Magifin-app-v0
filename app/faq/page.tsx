import type { Metadata } from "next"
import Link from "next/link"
import { Footer } from "@/components/landing/footer"
import { Header } from "@/components/landing/header"
import { Questions } from "@/components/landing/questions"
import { Button } from "@/components/ui/button"
import { UnsavedSimulationBanner } from "@/components/unsaved-simulation-banner"
import { NOT_COVERED_YET, OTHER_GAPS, UNCOVERED_CASES } from "@/lib/coverage"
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
          <section id="cas-non-calcules" className="scroll-mt-24 leading-relaxed text-muted-foreground">
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold tracking-tight text-foreground">
              Ce que Magifin ne calcule pas encore
            </h2>
            <p className="mt-4">{NOT_COVERED_YET}</p>
            <p className="mt-4">
              Pour les indépendants, Magifin pose la question avant de calculer. Il n&apos;affiche aucun montant dans ces
              cas :
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {UNCOVERED_CASES.filter(({ id }) => id !== "unknown").map(({ id, label, text }) => (
                <li key={id}>
                  <span className="font-medium text-foreground">{label}.</span> {text}
                </li>
              ))}
            </ul>
            <p className="mt-6">
              Ces montants ne sont pas comptés. Si vous en avez un, votre impôt réel sera différent de l&apos;estimation :
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {OTHER_GAPS.map((gap) => (
                <li key={gap}>{gap}</li>
              ))}
            </ul>
          </section>
        </div>
        <Button size="lg" className="mt-12" asChild>
          <Link href="/wizard?new=true">Estimer mon impôt</Link>
        </Button>
      </main>
      <Footer />
    </div>
  )
}
