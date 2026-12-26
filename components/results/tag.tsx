const TONES = {
  counted: "bg-accent/15",
  check: "bg-amber-500/15",
  partner: "bg-sky-500/15",
}

/** Keeps apart what the calculation holds, what is still to check, and what a partner offers */
export function Tag({ tone, children }: { tone: keyof typeof TONES; children: string }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-foreground ${TONES[tone]}`}
    >
      {children}
    </span>
  )
}
