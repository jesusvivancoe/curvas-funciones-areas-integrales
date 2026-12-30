import { useState, type KeyboardEvent } from 'react'
import { useI18n } from '../lib/i18n'
import type { Analysis } from '../lib/types'
import { Tex } from './Tex'

type Mode = 'math' | 'simple'
const MODES = [
  ['math', 'modeMath'],
  ['simple', 'modeSimple'],
] as const

export function Explanation({ a }: { a: Analysis }) {
  const { t, lang } = useI18n()
  const [mode, setMode] = useState<Mode>('math')
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    const next: Mode = mode === 'math' ? 'simple' : 'math'
    setMode(next)
    document.getElementById(`tab-${next}`)?.focus()
  }
  return (
    <section aria-labelledby="explain" className="min-w-0">
      <h2 id="explain" className="text-2xl">
        {t('explainTitle')}
      </h2>
      <div role="tablist" aria-labelledby="explain" className="mt-3 flex border-b border-line" onKeyDown={onKey}>
        {MODES.map(([id, label]) => (
          <button
            key={id}
            id={`tab-${id}`}
            role="tab"
            aria-selected={mode === id}
            aria-controls="steps"
            tabIndex={mode === id ? 0 : -1}
            onClick={() => setMode(id)}
            className="-mb-px min-h-11 border-b-3 border-transparent px-4 font-semibold text-muted aria-selected:border-accent aria-selected:text-ink"
          >
            {t(label)}
          </button>
        ))}
      </div>
      <ol id="steps" role="tabpanel" aria-labelledby={`tab-${mode}`} className="mt-5 space-y-6">
        {a.explanations[mode].map((s, i) => (
          <li key={i} className="grid grid-cols-[2rem_minmax(0,1fr)]">
            <span className="font-display text-xl text-muted">{i + 1}</span>
            <div className="min-w-0">
              <h3 className="text-xl">{s.title[lang]}</h3>
              <p className={`mt-1 max-w-[68ch] ${mode === 'simple' ? 'text-lg' : ''}`}>
                {s.text[lang]}
              </p>
              {s.latex.map((f) => (
                <Tex key={f} block>
                  {f}
                </Tex>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
