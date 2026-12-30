import { useCallback, useEffect, useState } from 'react'
import { API_URL, getExamples } from '../lib/api'
import { REPO, t } from '../lib/texts'
import type { Example } from '../lib/types'
import { HeroPlane } from './HeroPlane'

export function Home({ onPick, onExample }: { onPick: () => void; onExample: (e: Example) => void }) {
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
    <main className="mx-auto max-w-3xl px-5 pt-8 sm:pt-14">
      <div className="text-center">
        <h1 className="mx-auto max-w-[16ch] text-4xl sm:text-6xl">{t('title')}</h1>
        <p className="mx-auto mt-5 max-w-[44ch] font-serif text-lg text-muted sm:text-xl">
          {t('subtitle')}
        </p>
        <button className="btn-main mt-7 min-h-13 px-7 text-lg" onClick={onPick}>
          {t('cta')}
        </button>
      </div>

      <section className="mt-14" aria-labelledby="examples">
        <h2 id="examples" className="text-center text-xl">
          {t('examples')}
        </h2>
        {failed && (
          <p className="mt-4 text-center">
            {t('examplesError')}{' '}
            <button className="btn-text underline" onClick={load}>
              {t('retry')}
            </button>
          </p>
        )}
        <ul className="mt-4 flex min-h-28 flex-wrap justify-center gap-x-3 gap-y-4">
          {examples.map((e) => (
            <li key={e.id} className="w-[30%] sm:w-[18%]">
              <button className="group w-full" onClick={() => onExample(e)} title={e.note}>
                <img
                  src={API_URL + e.url}
                  alt=""
                  width={e.width}
                  height={e.height}
                  className="w-full rounded-sm transition-opacity group-hover:opacity-80"
                />
                <span className="mt-1.5 block font-serif group-hover:underline">{e.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14">
        <HeroPlane />
      </section>

      <footer className="mt-14 flex flex-wrap justify-center gap-x-6 gap-y-1 py-8 text-sm text-muted">
        <span>{t('privacy')}</span>
        <a className="underline underline-offset-4" href={REPO}>
          {t('source')}
        </a>
      </footer>
    </main>
  )
}
