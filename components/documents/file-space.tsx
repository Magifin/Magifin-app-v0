"use client"

import { useState, type FormEvent } from "react"
import { ExternalLink, Loader2, Plus } from "lucide-react"
import { UnlockCard } from "@/components/results/unlock-card"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  ACCEPTED_FILES,
  DOCUMENT_CATEGORIES,
  getFileProblem,
  maxDocuments,
  type DocumentCategory,
} from "@/lib/documents"
import type { StoredDocument } from "@/lib/supabase/types"
import type { UserDocuments } from "@/lib/use-documents"

const YEARS_KEPT = 8
const SELECT = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm"

const Failure = ({ message }: { message: string }) => (
  <p role="alert" className="text-sm text-destructive">
    {message}
  </p>
)

interface AddDialogProps {
  /** Year of the income in the current simulation */
  incomeYear: number
  onAdd: (file: File, category: DocumentCategory, year: number | null) => Promise<unknown>
  onClose: () => void
}

function AddDialog({ incomeYear, onAdd, onClose }: AddDialogProps) {
  const [file, setFile] = useState<File | null>(null)
  const [category, setCategory] = useState<DocumentCategory | "">("")
  const [year, setYear] = useState(String(incomeYear))
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const latest = Math.max(incomeYear, new Date().getFullYear())

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!file || !category) return
    setIsSaving(true)
    setError(null)
    try {
      await onAdd(file, category, year ? Number(year) : null)
      onClose()
    } catch (e) {
      setError((e as Error).message)
      setIsSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent>
        <form onSubmit={save} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Ajouter un fichier</DialogTitle>
            <DialogDescription>
              PDF ou photo, 10 Mo maximum. Il est gardé dans votre espace privé, en Europe : aucun autre utilisateur ne
              peut le voir.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="document-file">Fichier</Label>
            <Input
              id="document-file"
              type="file"
              accept={ACCEPTED_FILES}
              onChange={(e) => {
                const chosen = e.target.files?.[0] ?? null
                const problem = chosen && getFileProblem(chosen)
                setError(problem)
                setFile(problem ? null : chosen)
              }}
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="document-category">Catégorie</Label>
              <select
                id="document-category"
                className={SELECT}
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
              >
                <option value="" disabled>
                  Choisissez
                </option>
                {DOCUMENT_CATEGORIES.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="document-year">Année des revenus</Label>
              <select id="document-year" className={SELECT} value={year} onChange={(e) => setYear(e.target.value)}>
                {Array.from({ length: YEARS_KEPT }, (_, i) => latest - i).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
                <option value="">Toutes les années</option>
              </select>
            </div>
          </div>
          {error && <Failure message={error} />}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose} disabled={isSaving}>
              Annuler
            </Button>
            <Button type="submit" disabled={!file || !category || isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isSaving ? "Envoi…" : "Ajouter"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface DeleteDialogProps {
  document: StoredDocument
  onDelete: (document: StoredDocument) => Promise<void>
  onClose: () => void
}

function DeleteDialog({ document, onDelete, onClose }: DeleteDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const remove = async () => {
    setIsDeleting(true)
    setError(null)
    try {
      await onDelete(document)
      onClose()
    } catch (e) {
      setError((e as Error).message)
      setIsDeleting(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isDeleting && onClose()}>
      <DialogContent role="alertdialog">
        <DialogHeader>
          <DialogTitle>Supprimer ce document&nbsp;?</DialogTitle>
          <DialogDescription className="break-words">
            « {document.name} » sera supprimé définitivement de Magifin. Gardez une copie si l&apos;administration peut
            encore le demander.
          </DialogDescription>
        </DialogHeader>
        {error && <Failure message={error} />}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isDeleting}>
            Annuler
          </Button>
          <Button variant="destructive" onClick={remove} disabled={isDeleting}>
            {isDeleting ? "Suppression…" : "Supprimer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface FileActionsProps {
  /** The kept copies of one paper */
  copies: StoredDocument[]
  files: UserDocuments
}

/** Opens or deletes each kept copy. Several copies each show their own name. */
export function FileActions({ copies, files }: FileActionsProps) {
  const [toDelete, setToDelete] = useState<StoredDocument | null>(null)
  return (
    <>
      {copies.map((copy) => (
        <div key={copy.id} className={copies.length > 1 ? "flex w-full items-center gap-2" : "flex items-center gap-2"}>
          {copies.length > 1 && <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{copy.name}</span>}
          <Button variant="ghost" size="sm" onClick={() => setToDelete(copy)} aria-label={`Supprimer ${copy.name}`}>
            Supprimer
          </Button>
          <Button variant="outline" size="sm" className="min-w-24" asChild>
            <a
              href={`/api/documents/${copy.id}/file`}
              target="_blank"
              rel="noopener noreferrer"
              title={copy.name}
              aria-label={`Ouvrir ${copy.name}`}
            >
              <ExternalLink className="h-4 w-4" />
              Ouvrir
            </a>
          </Button>
        </div>
      ))}
      {toDelete && <DeleteDialog document={toDelete} onDelete={files.remove} onClose={() => setToDelete(null)} />}
    </>
  )
}

interface FileSpaceProps {
  files: UserDocuments
  /** Null until they are known */
  unlockedYears: number[] | null
}

const getSpace = ({ files, unlockedYears }: FileSpaceProps) => {
  const count = files.documents?.length ?? 0
  const max = maxDocuments(unlockedYears ?? [])
  return { count, max, isFree: unlockedYears?.length === 0, isFull: unlockedYears !== null && count >= max }
}

/** Keeps a file that belongs to no paper of the declaration, such as a letter */
export function AddOtherFile({ taxYear, ...space }: FileSpaceProps & { taxYear: number }) {
  const [isAdding, setIsAdding] = useState(false)
  const { isFull } = getSpace(space)
  return (
    <>
      <Button variant="outline" onClick={() => setIsAdding(true)} disabled={!space.files.documents || isFull}>
        <Plus className="h-4 w-4" />
        Ajouter un fichier
      </Button>
      {isFull && <p className="mt-2 text-sm text-foreground">Votre espace est plein. Supprimez un fichier pour en ajouter un autre.</p>}
      {isAdding && <AddDialog incomeYear={taxYear - 1} onAdd={space.files.add} onClose={() => setIsAdding(false)} />}
    </>
  )
}

/** How many files a free account has left, and the offer once it is full */
export function FileSpace({ taxYear, simulationId, ...space }: FileSpaceProps & { taxYear: number; simulationId?: string }) {
  const { count, max, isFree, isFull } = getSpace(space)
  if (!space.files.documents || !isFree) return null
  if (isFull) {
    return (
      <UnlockCard
        title="Gardez tous vos documents au même endroit"
        text={`Vos ${max} fichiers gratuits restent ici. Avec votre déclaration ${taxYear} débloquée, vous en gardez jusqu'à ${maxDocuments([taxYear])}.`}
        taxYear={taxYear}
        simulationId={simulationId}
        tab="documents"
      />
    )
  }
  return (
    <p className="text-sm text-muted-foreground">
      Compte gratuit : {count} fichier{count > 1 ? "s" : ""} sur {max}
    </p>
  )
}
