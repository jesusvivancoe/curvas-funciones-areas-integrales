import { useState } from 'react'
import { int, percent, sig } from '../lib/format'
import { useI18n } from '../lib/i18n'
import type { Analysis } from '../lib/types'
import { ConvergenceChart } from './Charts'
import { Explanation } from './Explanation'
import { MethodTable } from './MethodTable'
import { RegionPlane } from './RegionPlane'
import { Tex } from './Tex'
import { Warnings } from './Warnings'

interface Props {
  a: Analysis
  imageUrl: string
  trueArea: number | null
  busy: boolean
  onDegree: (degree: number | null) => void
  onFigure: () => Promise<string | null>
  onAdjust: () => void
  onOther: () => void
}

function download(href: string, name: string) {
  const link = document.createElement('a')
  link.href = href
  link.download = name
  link.click()
}

export default function Result({
  a, imageUrl, trueArea, busy, onDegree, onFigure, onAdjust, onOther,
}: Props) {
  const { t } = useI18n()
  const [preparing, setPreparing] = useState(false)
  const p = a.physical
  const curves = a.methods.find((m) => m.id === 'curves')
  const [low, high] = a.edge_range_px2

  const saveFigure = async () => {
    setPreparing(true)
    const url = await onFigure()
    if (url) download(url, 'integralvision.png')
    setPreparing(false)
  }
  const saveData = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ ...a, figure: undefined, mask: undefined }, null, 2)], {
        type: 'application/json',
      }),
    )
    download(url, 'integralvision.json')
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <section className="grid gap-x-12 gap-y-6 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div>
          <h1 className="font-sans text-base font-semibold text-muted">
            {t(p ? 'areaReal' : 'area')}
          </h1>
          <p className="font-display text-6xl leading-none tracking-[-0.02em] sm:text-7xl" data-testid="area">
            {p ? sig(p.area) : int(a.area_px2)}
            <span className="ml-2 text-3xl tracking-normal">{p ? p.unit : 'px'}²</span>
          </p>
          <p className="mt-3 text-sm text-muted">
            {t(p ? 'ifEdgeReal' : 'ifEdge')}:<br />
            {p ? `${sig(p.low)} – ${sig(p.high)} ${p.unit}²` : `${int(low)} – ${int(high)} px²`}
          </p>
        </div>
        <div className="min-w-0 border-line lg:border-l lg:pl-12">
          <Tex block>{a.latex.with_result}</Tex>
          <dl className="mt-2 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-[max-content_1fr]">
            {p && (
              <>
                <dt className="text-muted">{t('area')}</dt>
                <dd>{int(a.area_px2)} px²</dd>
              </>
            )}
            <dt className="text-muted">{t('integralArea')}</dt>
            <dd>
              {int(a.integral.area)} px²{p && ` = ${sig(p.integral_area)} ${p.unit}²`}
            </dd>
            <dt className="text-muted">{t('difference')}</dt>
            <dd>{percent(curves?.difference_percent ?? 0)}</dd>
            {trueArea !== null && (
              <>
                <dt className="text-muted">{t('trueArea')}</dt>
                <dd data-testid="true-area">
                  {int(trueArea)} px² ({percent((100 * (a.area_px2 - trueArea)) / trueArea)})
                </dd>
              </>
            )}
          </dl>
        </div>
      </section>

      <div className="mt-6 flex flex-wrap items-center gap-2 border-y border-line py-3">
        <button className="btn-quiet" onClick={onAdjust} disabled={busy}>
          {t('adjust')}
        </button>
        <button className="btn-quiet" onClick={onOther} disabled={busy}>
          {t('otherImage')}
        </button>
        <button className="btn-quiet" onClick={() => void saveFigure()} disabled={busy || preparing}>
          {t(preparing ? 'preparing' : 'figure')}
        </button>
        <button className="btn-quiet" onClick={saveData}>
          {t('data')}
        </button>
        <label className="flex items-center gap-2 text-sm md:ml-auto">
          {t('fit')}
          <select
            className="field"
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
        </label>
      </div>

      <div className="mt-8 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="min-w-0 space-y-10">
          <RegionPlane a={a} imageUrl={imageUrl} />
          {a.integral.kind === 'pieces' && <Pieces a={a} />}
          <section aria-labelledby="accuracy">
            <h2 id="accuracy" className="mb-3 text-2xl">
              {t('accuracy')}
            </h2>
            <Warnings items={a.warnings} />
          </section>
          <MethodTable a={a} />
          <ConvergenceChart a={a} />
        </div>
        <Explanation a={a} />
      </div>
    </main>
  )
}

function Pieces({ a }: { a: Analysis }) {
  const { t } = useI18n()
  return (
    <section aria-labelledby="pieces">
      <h2 id="pieces" className="text-2xl">
        {t('pieces')}
      </h2>
      <ul className="mt-2">
        {a.integral.pieces.map((p, i) => {
          const tex = a.latex.pieces[i]
          return (
            <li key={i} className="border-b border-line">
              <details>
                <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-5 text-sm">
                  <strong>
                    {t('piece')} {i + 1}
                  </strong>
                  <span>
                    {t('from')} {p.a.toFixed(0)} {t('to').toLowerCase()} {p.b.toFixed(0)}
                  </span>
                  <span className="ml-auto">{int(p.area)} px²</span>
                </summary>
                {tex && (
                  <div className="pb-3">
                    <p className="text-sm text-muted">{t('formulas')}</p>
                    {[tex.substitution, tex.upper, tex.lower, tex.evaluation].map((f) => (
                      <Tex key={f} block>
                        {f}
                      </Tex>
                    ))}
                  </div>
                )}
              </details>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
