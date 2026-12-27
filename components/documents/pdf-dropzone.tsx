"use client"

import { useRef, useState } from "react"
import { FileUp, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface PdfDropzoneProps {
  label: string
  isReading: boolean
  onFile: (file: File) => void
  /** Also accepts a photo. On a phone, the camera is then one of the choices. */
  withPhotos?: boolean
  busyText?: string
  className?: string
}

/** One document, dropped or chosen */
export function PdfDropzone({ label, isReading, onFile, withPhotos = false, busyText, className }: PdfDropzoneProps) {
  const input = useRef<HTMLInputElement>(null)
  const [isOver, setIsOver] = useState(false)
  const choose = (file: File | undefined) => {
    if (file && !isReading) onFile(file)
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setIsOver(true)
      }}
      onDragLeave={() => setIsOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setIsOver(false)
        choose(e.dataTransfer.files[0])
      }}
      className={cn(
        "flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed p-8 text-center transition-colors",
        isOver ? "border-primary bg-primary/5" : "border-border bg-card",
        className,
      )}
    >
      {isReading ? (
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      ) : (
        <FileUp className="h-8 w-8 text-primary" />
      )}
      <p className="font-medium text-foreground" aria-live="polite">
        {isReading ? (busyText ?? "Lecture de votre document…") : withPhotos ? "Déposez votre PDF ou votre photo ici" : "Déposez votre PDF ici"}
      </p>
      <Button onClick={() => input.current?.click()} disabled={isReading}>
        Choisir un fichier
      </Button>
      <input
        ref={input}
        type="file"
        accept={withPhotos ? "application/pdf,.pdf,image/jpeg,image/png,image/webp" : "application/pdf,.pdf"}
        className="sr-only"
        tabIndex={-1}
        aria-label={label}
        onChange={(e) => {
          choose(e.target.files?.[0])
          e.target.value = "" // The same file can be chosen again
        }}
      />
    </div>
  )
}
