import { useState, type KeyboardEvent } from 'react'
import { t } from '../lib/texts'
import type { Analysis } from '../lib/types'
import { Prose, Tex } from './Tex'

type Mode = 'math' | 'simple'
const MODES = [
  ['math', 'modeMath'],
  ['simple', 'modeSimple'],
] as const

/** Typeset like a LaTeX article: numbered sections, justified text, numbered equations. */
export function Explanation({ a }: { a: Analysis }) {
  const [mode, setMode] = useState<Mode>('math')
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    const next: Mode = mode === 'math' ? 'simple' : 'math'
    setMode(next)
    document.getElementById(`tab-${next}`)?.focus()
  }
  const steps = a.explanations[mode]
  const before = (i: number) => steps.slice(0, i).reduce((n, s) => n + s.latex.length, 0)
  return (
    <section>
      <div role="tablist" aria-label={t('modes')} className="flex justify-center gap-7" onKeyDown={onKey}>
        {MODES.map(([id, label]) => (
          <button
            key={id}
            id={`tab-${id}`}
            role="tab"
            aria-selected={mode === id}
            aria-controls="steps"
            tabIndex={mode === id ? 0 : -1}
            onClick={() => setMode(id)}
            className="min-h-11 border-b-3 border-transparent font-serif text-lg text-muted aria-selected:border-region aria-selected:text-ink"
          >
            {t(label)}
          </button>
        ))}
      </div>
      <article id="steps" role="tabpanel" aria-labelledby={`tab-${mode}`} className="article mt-6">
        {steps.map((s, i) => (
          <section key={`${mode}-${i}`}>
            <h2>
              <span className="mr-3">{i + 1}</span>{' '}
              {s.title}
            </h2>
            <p>
              <Prose>{s.text}</Prose>
            </p>
            {s.latex.map((f, j) => (
              <Tex key={j} block tag={mode === 'math' ? before(i) + j + 1 : undefined}>
                {f}
              </Tex>
            ))}
          </section>
        ))}
      </article>
    </section>
  )
}
