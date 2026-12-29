"use client"

import { useEffect, useState } from "react"
import { Check, Search } from "lucide-react"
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
import { searchMunicipalities } from "@/lib/postal-places"

interface Municipality {
  ins_code: string
  name: string
  rate: number
}

interface StepMunicipalityProps {
  taxYear: number | null
  value: string | null
  /** INS codes found in the tax return of the user */
  suggested: string[]
  onChange: (value: string) => void
}

const percent = (rate: number) =>
  `${(rate * 100).toLocaleString("fr-BE", { maximumFractionDigits: 2 })} %`

export function StepMunicipality({ taxYear, value, suggested, onChange }: StepMunicipalityProps) {
  const [municipalities, setMunicipalities] = useState<Municipality[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [listOpen, setListOpen] = useState(value === null && suggested.length === 0)
  const [search, setSearch] = useState("")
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
  const inDocument = value === null ? (municipalities ?? []).filter((m) => suggested.includes(m.ins_code)) : []
  const choose = (municipality: Municipality) => {
    onChange(municipality.ins_code)
    setListOpen(false)
    setSearch("")
  }

  return (
    <div>
      <StepHeading
        hint="Chaque commune ajoute son propre pourcentage à votre impôt. Il va de 0 à près de 9&nbsp;%."
        title="Dans quelle commune habitez-vous&nbsp;?"
        text={`Choisissez la commune où vous étiez domicilié(e) le 1er janvier ${year}.`}
      />

      {inDocument.length > 0 && (
        <div className="mt-6 rounded-xl border border-border bg-card p-4">
          <p className="text-sm font-semibold text-foreground">
            {inDocument.length === 1
              ? `Votre déclaration mentionne ${inDocument[0].name}. Y étiez-vous domicilié(e) le 1er janvier ${year}\u00A0?`
              : `Votre déclaration mentionne ces communes. Où étiez-vous domicilié(e) le 1er janvier ${year}\u00A0?`}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {inDocument.map((m) => (
              <Button key={m.ins_code} size="sm" onClick={() => choose(m)}>
                {inDocument.length === 1 ? `Oui, ${m.name}` : m.name}
              </Button>
            ))}
            <p className="text-sm text-muted-foreground">Sinon, cherchez votre commune ci-dessous.</p>
          </div>
        </div>
      )}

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
      ) : !listOpen && inDocument.length > 0 ? (
        // Closed, so that the municipality of the document is the first thing to look at
        <button
          type="button"
          onClick={() => setListOpen(true)}
          className="mt-6 flex h-11 w-full cursor-text items-center gap-2 rounded-xl border border-border bg-card px-3 text-left text-sm text-muted-foreground transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden />
          Code postal, commune ou village
        </button>
      ) : listOpen || (municipalities && !selected) ? (
        <Command
          className="mt-6 h-auto rounded-xl border border-border"
          shouldFilter={false}
        >
          <CommandInput
            autoFocus
            placeholder="Code postal, commune ou village"
            aria-label="Code postal, commune ou village"
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            <CommandEmpty>
              {municipalities ? "Aucune commune wallonne trouvée." : "Chargement des communes…"}
            </CommandEmpty>
            {searchMunicipalities(municipalities ?? [], search).map(({ municipality, detail }) => (
              <CommandItem
                key={municipality.ins_code}
                value={municipality.name}
                onSelect={() => choose(municipality)}
                className="rounded-lg px-3 py-2.5 data-[selected=true]:bg-primary/10 data-[selected=true]:text-foreground"
              >
                <Check className={municipality.ins_code === value ? "opacity-100" : "opacity-0"} />
                <span className="shrink-0">{municipality.name}</span>
                {detail && <span className="min-w-0 truncate text-muted-foreground">{detail}</span>}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      ) : null}
    </div>
  )
}
