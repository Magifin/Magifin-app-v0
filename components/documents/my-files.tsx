"use client"

import { useState, type FormEvent } from "react"
import { FileText, ImageIcon, Loader2, Plus, Trash2 } from "lucide-react"
import { UnlockCard } from "@/components/results/unlock-card"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  ACCEPTED_FILES,
  DOCUMENT_CATEGORIES,
  formatFileSize,
  FREE_DOCUMENTS,
  getFileProblem,
  maxDocuments,
  type DocumentCategory,
} from "@/lib/documents"
import type { StoredDocument } from "@/lib/supabase/types"
import type { useDocuments } from "@/lib/use-documents"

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
  onAdd: (file: File, category: DocumentCategory, year: number | null) => Promise<void>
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
          <DialogTitle>Supprimer ce document ?</DialogTitle>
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

interface MyFilesProps {
  files: ReturnType<typeof useDocuments>
  /** Null until they are known */
  unlockedYears: number[] | null
  /** The declaration someone is working on */
  taxYear: number
  simulationId?: string
}

/** The files kept in Magifin, by category: add, open and delete */
export function MyFiles({ files, unlockedYears, taxYear, simulationId }: MyFilesProps) {
  const [isAdding, setIsAdding] = useState(false)
  const [toDelete, setToDelete] = useState<StoredDocument | null>(null)
  const { documents, error } = files
  const count = documents?.length ?? 0
  const max = maxDocuments(unlockedYears ?? [])
  const isFree = unlockedYears?.length === 0
  const isFull = unlockedYears !== null && count >= max

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">Mes fichiers</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Gardez vos fiches et vos preuves ici. L&apos;administration peut les demander pendant 7 ans.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {isFree && documents && (
            <p className="text-sm text-muted-foreground">
              {Math.min(count, FREE_DOCUMENTS)} fichier{count > 1 ? "s" : ""} gratuit{count > 1 ? "s" : ""} sur{" "}
              {FREE_DOCUMENTS}
            </p>
          )}
          {/* The offer below takes its place */}
          {!(isFree && isFull) && (
            <Button onClick={() => setIsAdding(true)} disabled={!documents || isFull}>
              <Plus className="mr-2 h-4 w-4" />
              Ajouter un fichier
            </Button>
          )}
        </div>
      </div>

      <div className="mt-4">
        {error && <Failure message={error} />}
        {!documents && !error && <Loader2 className="h-5 w-5 animate-spin text-primary" aria-label="Chargement" />}
        {isFull && !isFree && (
          <p className="mb-4 text-sm text-foreground">
            Vous avez atteint {max} documents. Supprimez-en un pour en ajouter un autre.
          </p>
        )}
        {documents?.length === 0 && (
          <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Aucun fichier pour le moment.
          </p>
        )}
        {DOCUMENT_CATEGORIES.map(({ value, label }) => {
          const inCategory = documents?.filter((document) => document.category === value) ?? []
          if (!inCategory.length) return null
          return (
            <div key={value} className="mb-5">
              <h3 className="text-sm font-medium text-muted-foreground">{label}</h3>
              <ul className="mt-2 divide-y divide-border rounded-xl border border-border bg-card">
                {inCategory.map((document) => {
                  const Icon = document.mime_type === "application/pdf" ? FileText : ImageIcon
                  return (
                    <li key={document.id} className="flex items-center gap-3 px-4 py-3">
                      <Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <a
                          href={`/api/documents/${document.id}/file`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block truncate text-sm font-medium text-card-foreground underline-offset-4 hover:underline"
                        >
                          {document.name}
                        </a>
                        <p className="text-xs text-muted-foreground">
                          {document.tax_year ? `Revenus ${document.tax_year}` : "Toutes les années"} ·{" "}
                          {formatFileSize(document.size)}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setToDelete(document)}
                        aria-label={`Supprimer ${document.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>

      {isFull && isFree && (
        <UnlockCard
          title="Gardez tous vos documents au même endroit"
          text={`Vos ${FREE_DOCUMENTS} fichiers gratuits restent ici. Avec votre déclaration ${taxYear} débloquée, vous en gardez jusqu'à ${maxDocuments([taxYear])}, et Magifin lit vos fiches à votre place.`}
          taxYear={taxYear}
          simulationId={simulationId}
          tab="documents"
        />
      )}

      {isAdding && <AddDialog incomeYear={taxYear - 1} onAdd={files.add} onClose={() => setIsAdding(false)} />}
      {toDelete && <DeleteDialog document={toDelete} onDelete={files.remove} onClose={() => setToDelete(null)} />}
    </section>
  )
}
