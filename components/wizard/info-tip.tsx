"use client"

import { Info } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

/** The "i" next to a difficult term. Opens on a click, so it also works on a phone. */
export function InfoTip({ term, text }: { term: string; text: string }) {
  return (
    <Popover>
      <PopoverTrigger
        type="button"
        aria-label={`Explication : ${term}`}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
      >
        <Info className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 text-sm leading-relaxed">
        <p className="font-semibold text-foreground">{term}</p>
        <p className="mt-1 text-muted-foreground">{text}</p>
      </PopoverContent>
    </Popover>
  )
}
