"use client"

import { useEffect, useState } from "react"
import { Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { StepHeading } from "@/components/wizard/step-heading"
import { getDefaultTaxYear } from "@/lib/fiscal/tax-year"

interface Municipality {
  ins_code: string
  name: string
  rate: number
}

interface StepMunicipalityProps {
  taxYear: number | null
  value: string | null
  onChange: (value: string) => void
}

const percent = (rate: number) =>
  `${(rate * 100).toLocaleString("fr-BE", { maximumFractionDigits: 2 })} %`

/** "Liege" must find "Liège" */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()

export function StepMunicipality({ taxYear, value, onChange }: StepMunicipalityProps) {
  const [municipalities, setMunicipalities] = useState<Municipality[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [listOpen, setListOpen] = useState(value === null)
  const year = taxYear ?? getDefaultTaxYear()

  useEffect(() => {
    let active = true
    fetch(`/api/tax/municipalities?year=${year}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return
        if (data.ok) setMunicipalities(data.municipalities)
        else setFailed(true)
      })
      .catch(() => active && setFailed(true))
    return () => {
      active = false
    }
  }, [year])

  const selected = municipalities?.find((m) => m.ins_code === value)

  return (
    <div>
      <StepHeading
        hint="Chaque commune ajoute son propre pourcentage à votre impôt. Il va de 0 à près de 9 %."
        title="Dans quelle commune habitez-vous ?"
        text={`Choisissez la commune où vous étiez domicilié(e) le 1er janvier ${year}.`}
      />

      {selected && (
        <div className="mt-6 flex items-center gap-3 rounded-xl border border-primary bg-primary/5 px-4 py-3">
          <Check className="h-5 w-5 shrink-0 text-primary" />
          <p className="flex-1 text-sm text-foreground">
            <span className="font-semibold">{selected.name}</span> · taxe communale de{" "}
            {percent(selected.rate)}
          </p>
          {!listOpen && (
            <Button variant="outline" size="sm" onClick={() => setListOpen(true)}>
              Changer
            </Button>
          )}
        </div>
      )}

      {failed ? (
        <p className="mt-6 text-sm text-destructive">
          La liste des communes n&apos;a pas pu être chargée. Rechargez la page pour réessayer.
        </p>
      ) : listOpen || (municipalities && !selected) ? (
        <Command
          className="mt-6 h-auto rounded-xl border border-border"
          filter={(name, search) => {
            const at = plain(name).indexOf(plain(search))
            return at === 0 ? 1 : at > 0 ? 0.5 : 0
          }}
        >
          <CommandInput autoFocus placeholder="Cherchez votre commune" />
          <CommandList>
            <CommandEmpty>
              {municipalities ? "Aucune commune trouvée." : "Chargement des communes…"}
            </CommandEmpty>
            {municipalities?.map((m) => (
              <CommandItem
                key={m.ins_code}
                value={m.name}
                onSelect={() => {
                  onChange(m.ins_code)
                  setListOpen(false)
                }}
              >
                <Check className={m.ins_code === value ? "opacity-100" : "opacity-0"} />
                {m.name}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      ) : null}
    </div>
  )
}
