import type { Metadata } from "next"
import Link from "next/link"
import { Footer } from "@/components/landing/footer"
import { Header } from "@/components/landing/header"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "Compte supprimé | Magifin", robots: { index: false } }

export default function AccountDeletedPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-6 pt-28 pb-20 text-center">
        <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold text-balance text-foreground sm:text-4xl">
          Votre compte est supprimé
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Vos simulations, vos documents et vos informations sont effacés de Magifin.
        </p>
        <Button asChild size="lg" className="mt-8">
          <Link href="/">Retour à l&apos;accueil</Link>
        </Button>
      </main>
      <Footer />
    </div>
  )
}
