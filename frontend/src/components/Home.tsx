import { useCallback, useEffect, useState } from 'react'
import { API_URL, getExamples } from '../lib/api'
import { REPO, t } from '../lib/texts'
import type { Example } from '../lib/types'
import { TECHNIQUES } from '../lib/techniques'
import { Demo } from './Demo'
import { PixelIcon } from './PixelIcon'
import { Tex } from './Tex'

/** One to three: a plain outline, corners or holes, a confusing background. */
const DIFFICULTY: Record<string, number> = { leaf: 1, coin: 1, toast: 2, washer: 2, lake: 3 }

export function Home({
  onPick,
  onExample,
}: {
  onPick: () => void
  onExample: (e: Example) => void
}) {
  const [examples, setExamples] = useState<Example[]>([])
  const [failed, setFailed] = useState(false)

  const load = useCallback(() => {
    getExamples()
      .then((e) => {
        setExamples(e)
        setFailed(false)
      })
      .catch(() => setFailed(true))
  }, [])
  useEffect(load, [load])

  return (
    <main className="mx-auto max-w-6xl px-5 pt-5 text-center sm:pt-8">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        <div className="min-w-0">
          <h1 className="text-5xl sm:text-7xl lg:text-left">{t('title')}</h1>

          <button
            onClick={onPick}
            className="group mt-7 flex w-full flex-col items-center gap-4 rounded-sm border-3 border-dashed border-line bg-panel px-5 py-8 transition-colors hover:border-region sm:py-10"
          >
            <PixelIcon
              name="camera"
              className="size-20 text-region transition-transform group-hover:-translate-y-1"
            />
            <span className="font-pixel text-4xl sm:text-5xl">{t('cta')}</span>
            <span className="text-muted">{t('ctaHint')}</span>
          </button>

          <section className="mt-9" aria-labelledby="examples">
            <h2 id="examples" className="text-2xl sm:text-3xl">
              {t('examples')}
            </h2>
            {failed && (
              <p className="mt-3">
                {t('examplesError')}{' '}
                <button className="btn-text underline" onClick={load}>
                  {t('retry')}
                </button>
              </p>
            )}
            <ul className="mt-3 grid min-h-24 grid-cols-5 gap-2 sm:gap-4">
              {examples.map((e) => (
                <li key={e.id}>
                  <button className="group w-full" onClick={() => onExample(e)} title={e.note}>
                    <img
                      src={API_URL + e.url}
                      alt=""
                      width={e.width}
                      height={e.height}
                      className="aspect-square w-full rounded-sm object-cover outline-region group-hover:outline-4"
                    />
                    <span className="mt-1.5 block text-sm font-semibold sm:text-base">
                      {e.title}
                    </span>
                    <span
                      className="flex justify-center gap-0.5"
                      role="img"
                      aria-label={`${t('difficulty')}: ${DIFFICULTY[e.id] ?? 2}/3`}
                    >
                      {[1, 2, 3].map((n) => (
                        <PixelIcon
                          key={n}
                          name="star"
                          className={`size-3.5 ${n <= (DIFFICULTY[e.id] ?? 2) ? 'text-region' : 'text-line'}`}
                        />
                      ))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <Demo />
      </div>

      <section className="mt-14 text-left" aria-labelledby="story">
        <h2 id="story" className="text-4xl">
          {t('storyTitle')}
        </h2>
        <p className="mt-3 max-w-[62ch] text-lg text-muted">{t('story')}</p>
        <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TECHNIQUES.map((l) => (
            <li key={l.name} className="tile flex gap-4 p-4 sm:flex-col sm:gap-3">
              <PixelIcon name={l.icon} className="size-12 text-region" />
              <div className="min-w-0 grow">
                <h3 className="text-2xl leading-none">{l.name}</h3>
                <p className="text-sm text-muted">{l.era}</p>
                <p className="mt-1">{l.idea}</p>
                <Tex block>{l.formula}</Tex>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <footer className="mt-8 flex flex-wrap justify-center gap-x-5 pb-6 text-sm text-muted">
        <span>{t('privacy')}</span>
        <a className="underline underline-offset-4" href={REPO}>
          {t('source')}
        </a>
      </footer>
    </main>
  )
}
