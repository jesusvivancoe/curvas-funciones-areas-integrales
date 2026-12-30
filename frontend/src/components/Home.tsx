import { useCallback, useEffect, useState } from 'react'
import { API_URL, getExamples } from '../lib/api'
import { useI18n } from '../lib/i18n'
import type { Example } from '../lib/types'
import { HeroPlane } from './HeroPlane'

const REPO = 'https://github.com/jesusvivancoe/integralvision'

export function Home({ onPick, onExample }: { onPick: () => void; onExample: (e: Example) => void }) {
  const { t, lang } = useI18n()
  const [examples, setExamples] = useState<Example[] | null>(null)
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
    <main>
      <section className="graph-paper border-b border-line">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[5fr_6fr] lg:gap-14 lg:py-20">
          <div className="min-w-0">
            <h1 className="text-5xl tracking-[-0.02em] sm:text-6xl xl:text-7xl">{t('title')}</h1>
            <p className="mt-6 max-w-[34ch] text-xl text-muted">{t('subtitle')}</p>
            <button className="btn-main mt-8 min-h-13 px-6 text-lg" onClick={onPick}>
              {t('cta')}
            </button>
            <p className="mt-3 max-w-[44ch] text-sm text-muted">{t('dropHint')}</p>
          </div>
          <HeroPlane />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6" aria-labelledby="examples">
        <h2 id="examples" className="text-3xl">
          {t('examplesTitle')}
        </h2>
        <p className="mt-2 max-w-[65ch] text-muted">{t('examplesText')}</p>
        {failed && (
          <p className="mt-6 flex flex-wrap items-center gap-4">
            {t('examplesError')}
            <button className="btn-quiet" onClick={load}>
              {t('retry')}
            </button>
          </p>
        )}
        <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 lg:grid-cols-5">
          {(examples ?? (failed ? [] : Array.from({ length: 5 }, () => null))).map((e, i) =>
            e ? (
              <li key={e.id}>
                <button className="group w-full text-left" onClick={() => onExample(e)}>
                  <img
                    src={API_URL + e.url}
                    alt=""
                    width={e.width}
                    height={e.height}
                    className="w-full border border-line group-hover:border-accent"
                  />
                  <span className="mt-2 block font-semibold group-hover:underline">
                    {e.title[lang]}
                  </span>
                  <span className="block text-sm text-muted">{e.note[lang]}</span>
                </button>
              </li>
            ) : (
              <li key={i} className="aspect-4/3 animate-pulse bg-grid" aria-hidden />
            ),
          )}
        </ul>
      </section>

      <section className="border-t border-line bg-surface" aria-labelledby="how">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <h2 id="how" className="text-3xl">
            {t('howTitle')}
          </h2>
          <ol className="mt-6 grid gap-8 md:grid-cols-3">
            {([1, 2, 3] as const).map((i) => (
              <li key={i}>
                <h3 className="text-xl">
                  {i}. {t(`how${i}`)}
                </h3>
                <p className="mt-1 max-w-[42ch] text-muted">{t(`how${i}Text`)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap gap-x-8 gap-y-2 px-4 py-8 text-sm sm:px-6">
          <p className="grow text-muted">{t('privacy')}</p>
          <a className="underline underline-offset-4" href={REPO}>
            {t('source')}
          </a>
          <a className="underline underline-offset-4" href={`${API_URL}/api/docs`}>
            {t('apiDocs')}
          </a>
        </div>
      </footer>
    </main>
  )
}
