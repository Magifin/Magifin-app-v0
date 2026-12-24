"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { AccountDropdown } from "@/components/account-dropdown"
import { ChooseDocument } from "@/components/import/choose-document"
import { ReviewImport } from "@/components/import/review-import"
import { useAuth } from "@/lib/auth-context"
import type { ImportedAnswers } from "@/lib/wizard/import"

export default function ImportPage() {
  const { user } = useAuth()
  const [imported, setImported] = useState<ImportedAnswers | null>(null)

  const show = (next: ImportedAnswers | null) => {
    setImported(next)
    window.scrollTo(0, 0)
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/50 px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour
          </Link>
          {user && <AccountDropdown />}
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-6 py-10">
        {imported ? (
          <ReviewImport imported={imported} onRestart={() => show(null)} />
        ) : (
          <ChooseDocument onRead={show} />
        )}
      </main>
    </div>
  )
}
