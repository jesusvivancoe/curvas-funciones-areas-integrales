import { useCallback, useEffect, useState } from 'react'
import { API_URL, getExamples } from '../lib/api'
import { REPO, t } from '../lib/texts'
import type { Example } from '../lib/types'
import { Icon } from './Icon'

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
    <main className="mx-auto max-w-2xl px-5 pt-6 text-center sm:pt-9">
      <h1 className="text-[2rem] sm:text-5xl">{t('title')}</h1>

      <button
        onClick={onPick}
        className="group mt-7 flex w-full flex-col items-center gap-4 rounded-2xl border-2 border-dashed border-line px-5 py-10 transition-colors hover:border-region hover:bg-region/8 sm:py-12"
      >
        <span className="grid size-18 place-items-center rounded-full bg-region text-[#15181d]">
          <Icon name="photo" className="size-9" />
        </span>
        <span className="font-serif text-2xl sm:text-3xl">{t('cta')}</span>
        <span className="text-muted">{t('ctaHint')}</span>
      </button>

      <section className="mt-9" aria-labelledby="examples">
        <h2 id="examples" className="text-lg text-muted">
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
                  className="aspect-square w-full rounded-xl object-cover outline-region group-hover:outline-3"
                />
                <span className="mt-1.5 block font-serif text-sm sm:text-base">{e.title}</span>
              </button>
            </li>
          ))}
        </ul>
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
