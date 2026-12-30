import { useState } from 'react'
import { API_URL } from '../lib/api'
import { TECHNIQUES } from '../lib/techniques'
import { t } from '../lib/texts'
import type { Analysis } from '../lib/types'
import raw from '../demo.json'
import { Board } from './Board'
import { PixelIcon } from './PixelIcon'

/** Calculated beforehand by the backend: see backend/scripts/generate_demo.py. */
const demo = raw as unknown as Analysis

export function Demo() {
  const [level, setLevel] = useState(2)
  return (
    <section className="tile min-w-0 self-start p-4 text-left" aria-label={t('demo')}>
      <div className="mb-3 grid grid-cols-4 gap-2">
        {TECHNIQUES.map((x, i) => (
          <button
            key={x.name}
            aria-pressed={level === i}
            aria-label={x.name}
            title={x.name}
            onClick={() => setLevel(i)}
            className="grid min-h-12 place-items-center rounded-sm border-2 border-line aria-pressed:border-region aria-pressed:bg-region aria-pressed:text-on-region"
          >
            <PixelIcon name={x.icon} className="size-7" />
          </button>
        ))}
      </div>
      <h2 className="mb-2 text-center text-2xl">{TECHNIQUES[level]!.name}</h2>
      <Board a={demo} imageUrl={`${API_URL}/api/examples/leaf/image`} level={level} stacked />
    </section>
  )
}
