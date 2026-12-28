"use client"

import { useEffect, useState } from "react"
import { listWaitingFiles, type WaitingFile } from "@/lib/waiting-files"
import type { WizardAnswers } from "@/lib/wizard/answers"

/** The documents of a visitor that belong to these answers. Null until the browser has looked them up. */
export function useWaitingFiles({ keptDocuments }: WizardAnswers): WaitingFile[] | null {
  const [files, setFiles] = useState<WaitingFile[] | null>(null)

  useEffect(() => {
    let active = true
    const ids = Object.values(keptDocuments).flat()
    void listWaitingFiles().then((all) => active && setFiles(all.filter(({ id }) => ids.includes(id))))
    return () => {
      active = false
    }
  }, [keptDocuments])

  return files
}
