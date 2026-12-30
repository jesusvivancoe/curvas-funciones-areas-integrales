import katex from 'katex'
import { useMemo } from 'react'

/** KaTeX with trust disabled: it cannot emit links, scripts or raw HTML. */
export function Tex({ children, block = false }: { children: string; block?: boolean }) {
  const html = useMemo(
    () => katex.renderToString(children, { displayMode: block, throwOnError: false }),
    [children, block],
  )
  return block ? (
    <div className="formula" tabIndex={0} dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <span dangerouslySetInnerHTML={{ __html: html }} />
  )
}
