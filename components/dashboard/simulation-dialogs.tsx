"use client"

import { useEffect, useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { requestJson } from "@/lib/request-json"

const Failure = ({ message }: { message: string }) => (
  <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
    {message}
  </p>
)

interface RenameProps {
  /** Null while the dialog is closed */
  simulation: { id: string; name: string } | null
  onClose: () => void
  onRenamed: (id: string, name: string) => void
}

/** Stays open with the typed name when the server refuses it */
export function RenameSimulationDialog({ simulation, onClose, onRenamed }: RenameProps) {
  const [name, setName] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const id = simulation?.id
  const currentName = simulation?.name ?? ""
  useEffect(() => {
    setName(currentName)
    setError(null)
  }, [id, currentName])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const newName = name.trim()
    if (!simulation || !newName) return
    if (newName === simulation.name) return onClose()
    setIsSaving(true)
    setError(null)
    try {
      await requestJson(`/api/simulations/${simulation.id}`, "PATCH", { name: newName })
      onRenamed(simulation.id, newName)
      onClose()
    } catch (e) {
      setError(`Le nom n'a pas été changé. ${(e as Error).message}`)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open={simulation !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-describedby={undefined}>
        <form onSubmit={save} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Renommer la simulation</DialogTitle>
          </DialogHeader>
          <Input
            aria-label="Nom de la simulation"
            placeholder="Nouveau nom de la simulation"
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          {error && <Failure message={error} />}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
              Annuler
            </Button>
            <Button type="submit" disabled={isSaving || !name.trim()}>
              {isSaving ? "Enregistrement..." : "Enregistrer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface DeleteProps {
  /** Null while the dialog is closed */
  simulationId: string | null
  onClose: () => void
  onDeleted: (id: string) => void
}

export function DeleteSimulationDialog({ simulationId, onClose, onDeleted }: DeleteProps) {
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => setError(null), [simulationId])

  const remove = async () => {
    if (!simulationId) return
    setIsDeleting(true)
    setError(null)
    try {
      await requestJson(`/api/simulations/${simulationId}`, "DELETE")
      onDeleted(simulationId)
      onClose()
    } catch (e) {
      setError(`La simulation n'a pas été supprimée. ${(e as Error).message}`)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <Dialog open={simulationId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent role="alertdialog">
        <DialogHeader>
          <DialogTitle>Supprimer cette simulation&nbsp;?</DialogTitle>
          <DialogDescription>
            Cette action est irréversible. La simulation sera définitivement supprimée.
          </DialogDescription>
        </DialogHeader>
        {error && <Failure message={error} />}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isDeleting}>
            Annuler
          </Button>
          <Button variant="destructive" onClick={remove} disabled={isDeleting}>
            {isDeleting ? "Suppression..." : "Supprimer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
