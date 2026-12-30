import { useMemo, useState, type ReactNode } from 'react'
import { percent } from '../lib/format'
import { makePixels } from '../lib/pixels'
import { makeStrips, stripArea } from '../lib/strips'
import { measureText, precision, working } from '../lib/techniques'
import { t } from '../lib/texts'
import type { Analysis } from '../lib/types'
import { RegionPlane, type PlaneView } from './RegionPlane'
import { Prose, Tex } from './Tex'

/** One technique on a blackboard: the picture on one side, its formula and working on the other. */
export function Board({
  a,
  imageUrl,
  level,
  stacked = false,
  children,
}: {
  a: Analysis
  imageUrl: string
  level: number
  /** Picture above the working, for narrow places. */
  stacked?: boolean
  /** Goes under the working, in the same column. */
  children?: ReactNode
}) {
  const [strips, setStrips] = useState(8)
  const [limit, setLimit] = useState(false)
  const [grid, setGrid] = useState(12)
  const stripSum = useMemo(() => stripArea(makeStrips(a.slices, strips)), [a, strips])
  const pixels = useMemo(() => makePixels(a.slices, grid, ...a.region.y), [a, grid])
  const views: PlaneView[] = [
    { kind: 'classic' },
    { kind: 'analytic' },
    limit ? { kind: 'curves' } : { kind: 'strips', n: strips },
    { kind: 'pixels', n: grid },
  ]
  const w = working(a, level, {
    strips,
    stripSum,
    limit,
    cells: pixels.cells.length,
    across: grid,
    cellArea: pixels.area,
  })
  const show = measureText(a)
  const score = precision(w.area, a.area_px2)
  const columns = a.slices.runs.length

  return (
    <div
      className={
        stacked
          ? ''
          : 'grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]'
      }
    >
      <div className="min-w-0">
        <RegionPlane a={a} imageUrl={imageUrl} view={views[level]!} compact={stacked} />
        {level === 2 && (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
            {!limit && (
              <Dial
                label={t('strips')}
                value={strips}
                min={2}
                max={Math.min(200, columns)}
                onChange={setStrips}
              />
            )}
            <button className="btn-quiet" aria-pressed={limit} onClick={() => setLimit(!limit)}>
              {t(limit ? 'backToStrips' : 'toLimit')}
            </button>
          </div>
        )}
        {level === 3 && (
          <div className="mt-2 flex justify-center">
            <Dial
              label={t('squares')}
              value={grid}
              min={4}
              max={Math.min(120, columns)}
              onChange={setGrid}
            />
          </div>
        )}
      </div>

      <div className={`min-w-0 ${stacked ? 'mt-3' : 'flex flex-col'}`}>
        <dl className="space-y-2">
          <div>
            <dt className="font-pixel text-2xl text-accent">{t('formula')}</dt>
            <dd data-testid="formula">
              <div className="text-xl">
                <Tex block>{w.formula}</Tex>
              </div>
              <p className="text-center text-muted">
                <Prose>{w.meaning}</Prose>
              </p>
            </dd>
          </div>
          <div>
            <dt className="font-pixel text-2xl text-accent">
              {t(stacked ? 'exampleData' : 'yourData')}
            </dt>
            <dd>
              <div className="text-lg">
                <Tex block>{w.data}</Tex>
              </div>
            </dd>
          </div>
          <div>
            <dt className="font-pixel text-2xl text-accent">{t('result')}</dt>
            <dd>
              <p className="py-1 text-center text-3xl sm:text-4xl" data-testid="level-area">
                <Tex>{`A \\approx ${show(w.area)}`}</Tex>
              </p>
              <div className="flex justify-between font-semibold">
                <span>{t('precision')}</span>
                <span>
                  {score.toFixed(1)}%{' '}
                  <span className="text-muted">
                    ({percent((100 * (w.area - a.area_px2)) / a.area_px2)})
                  </span>
                </span>
              </div>
              <div
                className="mt-1 h-5 border-2 border-line p-0.5"
                role="meter"
                aria-label={t('precision')}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(score)}
              >
                <div className="bar h-full" style={{ width: `${score}%` }} />
              </div>
            </dd>
          </div>
        </dl>
        {children}
      </div>
    </div>
  )
}

function Dial({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (n: number) => void
}) {
  return (
    <label className="flex w-full max-w-sm items-center gap-3">
      <span className="shrink-0 font-semibold">{label}</span>
      <input
        type="range"
        className="h-11 w-full"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="w-12 shrink-0 text-right font-pixel text-4xl leading-none">{value}</span>
    </label>
  )
}
