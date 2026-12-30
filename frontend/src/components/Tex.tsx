import katex from 'katex'
import { useMemo } from 'react'

interface Props {
  children: string
  block?: boolean
  /** Equation number, set at the right margin. */
  tag?: number
}

/** KaTeX with trust disabled: it cannot emit links, scripts or raw HTML. */
export function Tex({ children, block = false, tag }: Props) {
  const html = useMemo(
    () =>
      katex.renderToString(children, { displayMode: block, throwOnError: false }),
    [children, block],
  )
  if (!block) {
    return <span className="whitespace-nowrap" dangerouslySetInnerHTML={{ __html: html }} />
  }
  const formula = (
    <div className="formula" tabIndex={0} dangerouslySetInnerHTML={{ __html: html }} />
  )
  if (!tag) return formula
  // The number has its own column, so a long formula scrolls instead of running over it.
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_2.4rem] items-center sm:grid-cols-[2.4rem_minmax(0,1fr)_2.4rem]">
      <span className="hidden sm:block" />
      {formula}
      <span className="text-right">({tag})</span>
    </div>
  )
}

/** Text with LaTeX between dollar signs. */
export function Prose({ children }: { children: string }) {
  return children.split('$').map((part, i) => (i % 2 ? <Tex key={i}>{part}</Tex> : part))
}
