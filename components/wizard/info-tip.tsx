"use client"

import { useRef, useState, type PointerEvent } from "react"
import { Info } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import type { Explanation } from "@/lib/wizard/explanations"

/** Long enough to move the mouse from the "i" to the text */
const CLOSE_DELAY = 150

/** The "i" next to a difficult term. Opens under the mouse, and with a click or a tap. */
export function InfoTip({ term, text, points }: Explanation) {
  const [isOpen, setIsOpen] = useState(false)
  // Opened with a click: then it stays until the next one
  const isPinned = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const enter = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return
    clearTimeout(timer.current)
    setIsOpen(true)
  }
  const leave = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || isPinned.current) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setIsOpen(false), CLOSE_DELAY)
  }

  return (
    <Popover
      open={isOpen}
      onOpenChange={(open) => {
        clearTimeout(timer.current)
        isPinned.current = open
        setIsOpen(open)
      }}
    >
      <PopoverTrigger
        type="button"
        aria-label={`Explication : ${term}`}
        onPointerEnter={enter}
        onPointerLeave={leave}
        onClick={(e) => {
          // The mouse opened it already: a click keeps it open instead of closing it
          if (!isOpen || isPinned.current) return
          e.preventDefault()
          isPinned.current = true
        }}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
      >
        <Info className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={16}
        onPointerEnter={enter}
        onPointerLeave={leave}
        // Under the mouse, the cursor stays in the amount that is being typed
        onOpenAutoFocus={(e) => !isPinned.current && e.preventDefault()}
        onCloseAutoFocus={(e) => !isPinned.current && e.preventDefault()}
        className="max-h-(--radix-popover-content-available-height) w-96 max-w-[calc(100vw-2rem)] overflow-y-auto text-sm leading-relaxed"
      >
        <p className="font-semibold text-foreground">{term}</p>
        <p className="mt-1 text-muted-foreground">{text}</p>
        {points && (
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-muted-foreground marker:text-primary">
            {points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}
