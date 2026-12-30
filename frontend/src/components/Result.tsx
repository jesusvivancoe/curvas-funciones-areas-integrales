import { useState, type ReactNode } from 'react'
import { int, percent, sig, texInt } from '../lib/format'
import type { Game } from '../lib/game'
import { t } from '../lib/texts'
import type { Analysis } from '../lib/types'
import { ErrorChart } from './ErrorChart'
import { Explanation } from './Explanation'
import { Icon } from './Icon'
import { Levels } from './Levels'
import { Tex } from './Tex'

interface Props {
  a: Analysis
  imageUrl: string
  trueArea: number | null
  busy: boolean
  onDegree: (degree: number | null) => void
  onFigure: () => Promise<string | null>
  onAdjust: () => void
  onOther: () => void
  game: Game
  /** The estimate made before seeing the answer, if any. */
  guess: { value: number; points: number } | null
  onQuiz: (level: number, points: number) => void
}

function download(href: string, name: string) {
  const link = document.createElement('a')
  link.href = href
  link.download = name
  link.click()
}

export default function Result({
  a, imageUrl, trueArea, busy, onDegree, onFigure, onAdjust, onOther, game, guess, onQuiz,
}: Props) {
  const [preparing, setPreparing] = useState(false)
  const p = a.physical
  const unit = `\\ \\text{${p ? p.unit : 'px'}}^2`
  const [low, high] = p ? [sig(p.low), sig(p.high)] : a.edge_range_px2.map(texInt)

  const saveFigure = async () => {
    setPreparing(true)
    const url = await onFigure()
    if (url) download(url, 'curvas-funciones-areas-integrales.png')
    setPreparing(false)
  }
  const saveData = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ ...a, figure: undefined, mask: undefined }, null, 2)], {
        type: 'application/json',
      }),
    )
    download(url, 'curvas-funciones-areas-integrales.json')
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <main className="mx-auto max-w-6xl px-4 pt-3 pb-16 sm:px-5">
      <Levels a={a} imageUrl={imageUrl} game={game} onQuiz={onQuiz}>
        <div className="mt-5 rounded-sm border-2 border-region px-3 pt-2 pb-3 text-center">
          <h2 className="text-2xl text-accent">{t(p ? 'areaReal' : 'final')}</h2>
          <p className="text-4xl sm:text-5xl" data-testid="area" data-value={p ? p.area : a.area_px2}>
            <Tex>{`${p ? sig(p.area) : texInt(a.area_px2)}${unit}`}</Tex>
          </p>
          <p className="text-muted">
            {t('margin')}: <Tex>{low!}</Tex> {t('to')} <Tex>{`${high}${unit}`}</Tex>
          </p>
          {trueArea !== null && (
            <p className="text-muted" data-testid="true-area" data-value={trueArea}>
              {t('trueArea')}: <Tex>{`${texInt(trueArea)}\\ \\text{px}^2`}</Tex> (
              {percent((100 * (a.area_px2 - trueArea)) / trueArea)})
            </p>
          )}
          {guess && (
            <p className="mt-1" role="status">
              {t('guessWas')} {guess.value} % {t('guessReal')}{' '}
              {((100 * a.area_px2) / (a.image.width * a.image.height)).toFixed(1)} %:{' '}
              <b className="font-pixel text-2xl font-normal">+{guess.points}</b>
            </p>
          )}
        </div>
      </Levels>

      <div className="mt-5 mb-10 flex flex-wrap justify-center gap-x-2">
        <button className="btn-text" onClick={onAdjust} disabled={busy}>
          <Icon name="undo" />
          {t('adjust')}
        </button>
        <button className="btn-text" onClick={onOther} disabled={busy}>
          <Icon name="photo" />
          {t('otherImage')}
        </button>
      </div>

      <div className="mx-auto max-w-3xl">
      <h2 className="mb-2 text-center text-3xl sm:text-4xl">{t('solution')}</h2>
      <div className="tile px-4 py-5 sm:px-8">
        <Explanation a={a} />
      </div>

      <div className="tile mt-8 px-4 sm:px-6">
        {a.integral.kind === 'pieces' && (
          <Fold title={t('pieces')}>
            {a.latex.pieces.map((tex, i) => (
              <div key={i} className="mb-4">
                <h3 className="font-serif font-bold">
                  {t('piece')} {i + 1}
                </h3>
                {[tex.limits, tex.substitution, tex.upper, tex.lower, tex.evaluation].map((f) => (
                  <Tex key={f} block>
                    {f}
                  </Tex>
                ))}
              </div>
            ))}
          </Fold>
        )}
        <Fold title={t('compareTitle')}>
          <Methods a={a} />
          <ErrorChart a={a} />
        </Fold>
        <Fold title={t('accuracy')}>
          <ul className="list-disc space-y-2 pl-5 font-serif">
            {a.warnings.map((w) => (
              <li key={w.code}>{w.text}</li>
            ))}
          </ul>
        </Fold>
        <Fold title={t('options')}>
              <select
                className="field"
                aria-label={t('fit')}
                disabled={busy}
                value={a.integral.degree ?? ''}
                onChange={(e) => onDegree(e.target.value === '' ? null : Number(e.target.value))}
              >
                <option value="">{t('fitAuto')}</option>
                {[1, 2, 3, 4, 5, 6, 8, 10].map((d) => (
                  <option key={d} value={d}>
                    {t('fitDegree')} {d}
                  </option>
                ))}
              </select>
        </Fold>
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button className="btn-text" onClick={() => void saveFigure()} disabled={busy || preparing}>
          <Icon name="down" />
          {t(preparing ? 'preparing' : 'figure')}
        </button>
        <button className="btn-text" onClick={saveData}>
          <Icon name="down" />
          {t('data')}
        </button>
      </div>
      </div>
    </main>
  )
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-t-2 border-line first:border-t-0">
      <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between font-pixel text-2xl [&::-webkit-details-marker]:hidden">
        {title}
        <svg viewBox="0 0 20 20" className="size-4 text-muted transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="m4 7 6 6 6-6" />
        </svg>
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  )
}

/** Ruled like a LaTeX table (booktabs). */
function Methods({ a }: { a: Analysis }) {
  return (
    <table className="mx-auto w-full max-w-xl border-y-2 border-ink font-serif">
      <thead>
        <tr className="border-b border-ink">
          <th className="py-1.5 text-left">{t('method')}</th>
          <th className="py-1.5 text-right">
            <Tex>{'A\\ (\\text{px}^2)'}</Tex>
          </th>
          <th className="py-1.5 text-right">{t('difference')}</th>
        </tr>
      </thead>
      <tbody>
        {a.methods.map((m) => (
          <tr key={m.id}>
            <td className="py-1">{t(`m_${m.id}`)}</td>
            <td className="py-1 text-right" data-method={m.id}>
              {int(m.area)}
            </td>
            <td className="py-1 text-right">
              {m.id === 'pixels' ? '' : percent(m.difference_percent)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
