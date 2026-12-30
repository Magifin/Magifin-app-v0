"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { MessageCircle, X } from "lucide-react"
import { Fold } from "@/components/ui/fold"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { questionsFor, searchHelp } from "@/lib/help"
import { cn } from "@/lib/utils"

/** The round button at the bottom right of every page. The answers are written in advance: nothing is sent. */
export function HelpBox() {
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(false)
  const [text, setText] = useState("")
  const isSearching = text.trim().length > 1
  const questions = isSearching ? searchHelp(text) : questionsFor(pathname)

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        aria-label={isOpen ? "Fermer l'aide" : "Ouvrir l'aide"}
        className={cn(
          "fixed right-4 bottom-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:right-6 sm:bottom-6 print:hidden",
          // Next to "Précédent" when a page has its own buttons at the bottom, so it never covers an answer
          "max-lg:in-[body:has([data-bottom-bar])]:right-auto max-lg:in-[body:has([data-bottom-bar])]:bottom-[max(1rem,env(safe-area-inset-bottom))] max-lg:in-[body:has([data-bottom-bar])]:left-16 max-lg:in-[body:has([data-bottom-bar])]:h-9 max-lg:in-[body:has([data-bottom-bar])]:w-9 max-lg:in-[body:has([data-bottom-bar])]:shadow-none sm:max-lg:in-[body:has([data-bottom-bar])]:left-44",
          "lg:in-[body:has([data-bottom-bar])]:bottom-24",
        )}
      >
        {isOpen ? <X className="h-5 w-5" aria-hidden /> : <MessageCircle className="h-5 w-5" aria-hidden />}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        sideOffset={12}
        collisionPadding={16}
        aria-label="Aide"
        // On a phone the keyboard would cover the questions
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="flex max-h-[min(34rem,var(--radix-popover-content-available-height))] w-[min(23rem,calc(100vw-2rem))] flex-col rounded-2xl p-0 shadow-xl"
      >
        <div className="border-b border-border p-4">
          <p className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">Besoin d&apos;aide&nbsp;?</p>
          <Input
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Écrivez un mot"
            aria-label="Chercher une réponse"
            className="mt-3"
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4" aria-live="polite">
          {questions.length > 0 ? (
            <div className="divide-y divide-border">
              {questions.map(({ question, answer }) => (
                <Fold key={question} title={question} className="text-sm">
                  <p className="pb-4 leading-relaxed text-muted-foreground">{answer}</p>
                </Fold>
              ))}
            </div>
          ) : (
            <p className="py-5 text-sm leading-relaxed text-muted-foreground">
              Nous n&apos;avons pas encore de réponse à cette question. Essayez un autre mot.
            </p>
          )}
        </div>
        <Link
          href="/faq"
          onClick={() => setIsOpen(false)}
          className="border-t border-border p-4 text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          Voir toutes les questions
        </Link>
      </PopoverContent>
    </Popover>
  )
}
