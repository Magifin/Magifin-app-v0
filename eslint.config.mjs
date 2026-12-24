import nextTypescript from "eslint-config-next/typescript"
import nextVitals from "eslint-config-next/core-web-vitals"

const config = [
  // components/ui holds shadcn components, kept as they were generated
  { ignores: [".next/**", "next-env.d.ts", "components/ui/**", "hooks/use-toast.ts", "hooks/use-mobile.ts"] },
  ...nextVitals,
  ...nextTypescript,
  // Advice about speed, not about errors: it stays visible without blocking a change
  { rules: { "react-hooks/set-state-in-effect": "warn" } },
]

export default config
