import { useEffect, useState } from "react"

/** The answers only hold the code of the municipality. Undefined until the name is known. */
export function useMunicipalityName(code: string | null, taxYear: number | null): string | undefined {
  const [found, setFound] = useState<{ code: string; name?: string }>()
  useEffect(() => {
    if (!code || !taxYear) return
    const controller = new AbortController()
    fetch(`/api/tax/municipalities?year=${taxYear}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data: { municipalities?: { ins_code: string; name: string }[] }) =>
        setFound({ code, name: data.municipalities?.find(({ ins_code }) => ins_code === code)?.name }),
      )
      .catch(() => {}) // The rest of the page is still useful
    return () => controller.abort()
  }, [code, taxYear])
  return found?.code === code ? found?.name : undefined
}
