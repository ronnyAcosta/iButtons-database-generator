import type { ReactNode } from 'react'

interface PanelProps {
  /** Step number shown next to the title. */
  step: string
  title: string
  children: ReactNode
}

/** Block in the controls column: step number, title and content. */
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
