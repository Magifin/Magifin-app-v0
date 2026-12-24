import { Checkbox } from "@/components/ui/checkbox"
import { cn } from "@/lib/utils"

export interface NoIncomeProps {
  value: boolean
  onChange: (value: boolean) => void
  incomeYear: number | null
}

/** The only way to tell "I had no income" from "I have not filled it in yet" */
export function NoIncome({ value, onChange, incomeYear }: NoIncomeProps) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-sm transition-colors",
        value ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/40",
      )}
    >
      <Checkbox checked={value} onCheckedChange={(checked) => onChange(checked === true)} className="mt-0.5" />
      <span>
        <span className="font-medium text-foreground">Aucun revenu{incomeYear ? ` en ${incomeYear}` : ""}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">
          Ni salaire, ni pension, ni chômage, ni autre allocation. Les intérêts et dividendes ne comptent pas ici.
        </span>
      </span>
    </label>
  )
}
