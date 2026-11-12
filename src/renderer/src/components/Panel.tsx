import type { ReactNode } from 'react'

interface PanelProps {
  /** Número de paso que se muestra junto al título. */
  step: string
  title: string
  children: ReactNode
}

/** Bloque de la columna de controles: número de paso, título y contenido. */
export function Panel({ step, title, children }: PanelProps): React.JSX.Element {
  return (
    <section className="border-b border-border px-5 py-5 last:border-b-0">
      <h2 className="mb-3 flex items-baseline gap-2.5 text-[0.8rem] font-semibold tracking-[0.08em] uppercase">
        <span className="font-mono text-xs font-normal text-muted-foreground">{step}</span>
        {title}
      </h2>
      {children}
    </section>
  )
}
