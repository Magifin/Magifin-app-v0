"use client"

import { useState, type FormEvent } from "react"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { requestJson } from "@/lib/request-json"
import { useInsuranceRequest } from "@/lib/use-insurance-request"
import { wizardStore } from "@/lib/wizard-store"

/** Erases the account and everything in it, after the password is typed again */
export function DeleteAccount() {
  const { request } = useInsuranceRequest()
  const [password, setPassword] = useState("")
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const erase = async (event: FormEvent) => {
    event.preventDefault()
    if (!password) return setError("Écrivez votre mot de passe.")
    setIsDeleting(true)
    setError(null)
    try {
      await requestJson("/api/account", "DELETE", { password })
      // The answers and files that this browser kept for the account
      wizardStore.setUser(null)
      window.location.replace("/auth/account-deleted")
    } catch (e) {
      setError((e as Error).message)
      setIsDeleting(false)
    }
  }

  return (
    <section className="mt-6 max-w-lg rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">
        Supprimer mon compte
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Vos simulations, vos documents et vos informations sont effacés tout de suite.
      </p>
      <AlertDialog
        onOpenChange={() => {
          setPassword("")
          setError(null)
        }}
      >
        <AlertDialogTrigger asChild>
          <Button variant="outline" className="mt-4">
            Supprimer mon compte
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <form noValidate className="grid gap-4" onSubmit={(event) => void erase(event)}>
            <AlertDialogHeader>
              <AlertDialogTitle>Supprimer votre compte pour toujours&nbsp;?</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-3 text-left">
                  <p>Tout est effacé, et personne ne peut le récupérer&nbsp;:</p>
                  <ul className="list-disc space-y-1 pl-5 marker:text-primary">
                    <li>vos simulations et vos réponses ;</li>
                    <li>vos documents ;</li>
                    <li>les déclarations débloquées ;</li>
                    <li>votre nom et votre e-mail.</li>
                  </ul>
                  {request && (
                    <p>
                      Votre demande d&apos;assurance est effacée aussi. Si Maron vous a déjà contacté, demandez-lui
                      d&apos;effacer vos informations de son côté.
                    </p>
                  )}
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div>
              <Label htmlFor="delete-password">Votre mot de passe, pour confirmer</Label>
              <Input
                id="delete-password"
                type="password"
                autoComplete="current-password"
                className="mt-2 h-11"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                  setError(null)
                }}
              />
              {error && (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  {error}
                </p>
              )}
            </div>
            <AlertDialogFooter>
              <Button type="submit" variant="outline" disabled={isDeleting}>
                {isDeleting ? "Suppression…" : "Supprimer pour toujours"}
              </Button>
              <AlertDialogCancel
                disabled={isDeleting}
                className="border-transparent bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
              >
                Garder mon compte
              </AlertDialogCancel>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
