import { useState } from 'react'
import { t } from '../lib/texts'
import type { Analysis } from '../lib/types'
import { RegionPlane } from './RegionPlane'

/** Estimate first, calculate later. It can always be skipped. */
export function Guess({ a, imageUrl, onDone }: { a: Analysis; imageUrl: string; onDone: (guess: number | null) => void }) {
  const [value, setValue] = useState(50)
  return (
    <main className="mx-auto max-w-2xl px-5 pt-4 pb-10 text-center">
      <h1 className="text-4xl sm:text-5xl">{t('guessTitle')}</h1>
      <div className="mt-4">
        <RegionPlane a={a} imageUrl={imageUrl} view={{ kind: 'plain' }} whole />
      </div>
      <div className="mx-auto mt-4 flex max-w-md items-center gap-4">
        <input
          type="range"
          min={1}
          max={100}
          value={value}
          aria-label={t('guessLabel')}
          className="h-11 w-full"
          onChange={(e) => setValue(Number(e.target.value))}
        />
        <output className="w-24 shrink-0 font-pixel text-6xl leading-none">{value}%</output>
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <button className="btn-main min-w-52 text-lg" onClick={() => onDone(value)}>
          {t('guessGo')}
        </button>
        <button className="btn-text" onClick={() => onDone(null)}>
          {t('guessSkip')}
        </button>
      </div>
    </main>
  )
}
