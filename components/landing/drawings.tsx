import type { ReactNode } from "react"

/** Small pictures of what each part of Magifin shows. They say nothing that the text does not say. */
const Drawing = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 320 160" aria-hidden className="block w-full bg-accent/10">
    {children}
  </svg>
)

const Sheet = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }) => (
  <rect x={x} y={y} width={width} height={height} rx="12" className="fill-card stroke-border" />
)

/** A tax return: a few lines, one that was missing, and the result */
export const TaxDrawing = () => (
  <Drawing>
    <Sheet x={85} y={22} width={150} height={150} />
    {[0, 1, 2].map((row) => (
      <g key={row} transform={`translate(103 ${44 + row * 22})`}>
        <rect width={[62, 48, 56][row]} height="7" rx="3.5" className="fill-muted-foreground/25" />
        <rect x="88" width="26" height="7" rx="3.5" className={row === 1 ? "fill-primary" : "fill-muted-foreground/25"} />
      </g>
    ))}
    <line x1="103" x2="217" y1="112" y2="112" className="stroke-border" />
    <rect x="103" y="124" width="40" height="10" rx="5" className="fill-muted-foreground/25" />
    <rect x="171" y="122" width="46" height="14" rx="7" className="fill-primary" />
    <circle cx="235" cy="70" r="17" className="fill-primary" />
    <path d="m227.5 70.5 5 5 10-11" className="fill-none stroke-primary-foreground" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </Drawing>
)

/** Savings that grow every year, with the part that comes back from the tax */
export const InsuranceDrawing = () => (
  <Drawing>
    {Array.from({ length: 9 }, (_, i) => {
      const height = 22 + i * 11
      const back = height * 0.3
      return (
        <g key={i} transform={`translate(${68 + i * 21} 0)`}>
          <rect y={138 - height} width="14" height={back - 2} rx="3" className="fill-primary" />
          <rect y={138 - height + back} width="14" height={height - back} rx="3" className="fill-primary/25" />
        </g>
      )
    })}
    <line x1="58" x2="262" y1="142" y2="142" className="stroke-muted-foreground/30" strokeWidth="2" strokeLinecap="round" />
    <path d="M104 26c7 5 13 6 19 7v14c0 12-8 20-19 25-11-5-19-13-19-25V33c6-1 12-2 19-7Z" className="fill-primary" />
    <path d="m95 48 7 7 12-13" className="fill-none stroke-primary-foreground" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
  </Drawing>
)

/** A budget in parts, next to a balance that goes up */
export const FinanceDrawing = () => (
  <Drawing>
    <g className="fill-none" strokeWidth="17" transform="rotate(-90 103 80)">
      <circle cx="103" cy="80" r="36" pathLength="100" strokeDasharray="48 52" className="stroke-primary" />
      <circle cx="103" cy="80" r="36" pathLength="100" strokeDasharray="27 73" strokeDashoffset="-50" className="stroke-primary/55" />
      <circle cx="103" cy="80" r="36" pathLength="100" strokeDasharray="19 81" strokeDashoffset="-79" className="stroke-primary/25" />
    </g>
    <Sheet x={165} y={38} width={105} height={84} />
    <path d="M179 102c12-3 16-14 27-13s15-12 25-14 14-11 25-17" className="fill-none stroke-primary" strokeWidth="4" strokeLinecap="round" />
    <circle cx="256" cy="58" r="6" className="fill-primary" />
  </Drawing>
)
