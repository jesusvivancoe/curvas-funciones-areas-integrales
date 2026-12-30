import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { int, percent, sig, texInt } from '../lib/format'
import { QUIZZES, type Game } from '../lib/game'
import { makePixels } from '../lib/pixels'
import { makeStrips, stripArea } from '../lib/strips'
import { t } from '../lib/texts'
import type { Analysis } from '../lib/types'
import { PixelIcon, type PixelName } from './PixelIcon'
import { RegionPlane, type PlaneView } from './RegionPlane'
import { Tex } from './Tex'

export const LEVELS: { icon: PixelName; name: string; era: string; idea: string }[] = [
  { icon: 'classic', name: 'Geometría clásica', era: 'Antigüedad', idea: 'Una fórmula para cada figura conocida.' },
  { icon: 'analytic', name: 'Geometría analítica', era: 'Siglo XVII', idea: 'Las figuras se vuelven coordenadas y ecuaciones.' },
  { icon: 'calculus', name: 'Cálculo integral', era: 'Siglos XVII a XIX', idea: 'Límites e integrales para bordes curvos.' },
  { icon: 'computing', name: 'Computación', era: 'Siglo XX a hoy', idea: 'Casi cualquier región, píxel a píxel.' },
]
const SHAPES = { rectangle: 'un rectángulo', circle: 'un círculo', ellipse: 'una elipse', triangle: 'un triángulo' }

const precision = (area: number, reference: number) =>
  Math.max(0, 100 - (100 * Math.abs(area - reference)) / reference)

export function Levels({ a, imageUrl, game, onQuiz }: {
  a: Analysis
  imageUrl: string
  game: Game
  onQuiz: (level: number, points: number) => void
}) {
  const [level, setLevel] = useState(0)
  const [strips, setStrips] = useState(8)
  const [curves, setCurves] = useState(false)
  const [grid, setGrid] = useState(12)
  const { classic, analytic } = a.journey
  const p = a.physical
  const factor = p ? p.area / a.area_px2 : 1
  const unit = p ? p.unit : 'px'
  const show = (px: number) => (p ? sig(px * factor) : texInt(px))

  const stripSum = useMemo(() => stripArea(makeStrips(a.slices, strips)), [a, strips])
  const pixels = useMemo(() => makePixels(a.slices, grid, ...a.region.y), [a, grid])
  const maxGrid = Math.min(120, a.slices.runs.length)

  const areas = [classic.area, analytic.area, curves ? a.integral.area : stripSum, pixels.area]
  const best = [classic.area, analytic.area, a.integral.area, a.area_px2]
  const views: PlaneView[] = [
    { kind: 'classic' },
    { kind: 'analytic' },
    curves ? { kind: 'curves' } : { kind: 'strips', n: strips },
    { kind: 'pixels', n: grid },
  ]
  const formulas = [
    `${classic.latex} \\approx ${texInt(classic.area)}\\ \\text{px}^2`,
    `A = \\frac12\\left|\\sum_{i=1}^{${analytic.vertices}} (x_i\\,y_{i+1} - x_{i+1}\\,y_i)\\right| \\approx ${texInt(analytic.area)}\\ \\text{px}^2`,
    curves
      ? a.latex.with_result
      : `\\sum_{i=1}^{${strips}} h(x_i)\\,\\Delta x = ${texInt(stripSum)} \\quad\\xrightarrow{\\ n\\to\\infty\\ }\\quad \\int_a^b h(x)\\,dx`,
    `A \\approx ${texInt(pixels.cells.length)}\\ \\text{cuadros} \\cdot (${pixels.size.toFixed(1)})^2 = ${texInt(pixels.area)}\\ \\text{px}^2`,
  ]
  const fits = classic.overlap_percent > 97
  const texts: ReactNode[] = [
    <>
      La figura conocida que más se parece a tu objeto es <b>{SHAPES[classic.shape]}</b>.{' '}
      {fits
        ? 'Encaja casi a la perfección, y por eso la fórmula funciona tan bien.'
        : `Solo coinciden en un ${classic.overlap_percent.toFixed(0)} %: la fórmula es buena, pero tu objeto no es esa figura.`}
      {a.region.holes > 0 && ' Además, la fórmula no sabe que hay un hueco.'}
    </>,
    <>
      En un plano, cada punto del borde tiene coordenadas y cada lado es la ecuación de una recta.
      Con <b>{analytic.vertices} puntos</b> ya se puede calcular el área de una figura sin nombre.
    </>,
    <>
      Corta la región en franjas y hazlas cada vez más finas. El <b>límite</b> de esa suma es la
      integral, que mide regiones con bordes curvos.
    </>,
    <>
      El computador cubre la región con cuadros diminutos y los cuenta. No necesita saber qué figura
      es: funciona con curvas, huecos y <b>bordes irregulares</b>.
    </>,
  ]
  const now = LEVELS[level]!
  const score = precision(areas[level]!, a.area_px2)

  const onKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    const next = (level + step + 4) % 4
    setLevel(next)
    document.getElementById(`level-${next}`)?.focus()
  }

  return (
    <section aria-labelledby="levels">
      <h2 id="levels" className="text-center text-3xl sm:text-4xl">
        {t('levelsTitle')}
      </h2>
      <div role="tablist" aria-labelledby="levels" className="mt-4 grid grid-cols-4 gap-1.5 sm:gap-3" onKeyDown={onKey}>
        {LEVELS.map((l, i) => (
          <button
            key={l.name}
            id={`level-${i}`}
            role="tab"
            aria-selected={level === i}
            aria-controls="level"
            tabIndex={level === i ? 0 : -1}
            onClick={() => setLevel(i)}
            className="tile flex flex-col items-center gap-1.5 px-1 py-3 text-center aria-selected:border-region aria-selected:bg-region aria-selected:text-on-region"
          >
            <PixelIcon name={l.icon} className="size-8 sm:size-10" />
            <span className="text-xs leading-tight font-semibold sm:text-base">{l.name}</span>
            <span className="font-pixel text-xl leading-none sm:text-3xl">
              {i < 3 ? `${precision(best[i]!, a.area_px2).toFixed(i < 2 ? 0 : 1)}%` : t('reference')}
            </span>
          </button>
        ))}
      </div>

      <div id="level" role="tabpanel" aria-labelledby={`level-${level}`} className="tile mt-3 p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6">
          <h3 className="text-2xl sm:text-3xl">
            Nivel {level + 1}: {now.name}
          </h3>
          <span className="text-muted">{now.era}</span>
        </div>
        <p className="mt-2 text-lg">{texts[level]}</p>

        <div className="mt-4">
          <RegionPlane a={a} imageUrl={imageUrl} view={views[level]!} />
        </div>

        {level === 2 && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {!curves && (
              <Dial label={t('strips')} value={strips} min={2} max={Math.min(200, a.slices.runs.length)} onChange={setStrips} />
            )}
            <button className="btn-quiet" aria-pressed={curves} onClick={() => setCurves(!curves)}>
              {t(curves ? 'backToStrips' : 'toLimit')}
            </button>
          </div>
        )}
        {level === 3 && (
          <div className="mt-3 flex justify-center">
            <Dial label={t('squares')} value={grid} min={4} max={maxGrid} onChange={setGrid} />
          </div>
        )}

        <div className="mt-2 text-center">
          <Tex block>{formulas[level]!}</Tex>
        </div>
        <div className="mt-3 grid items-center gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]">
          <p className="text-center text-3xl sm:text-4xl" data-testid="level-area">
            <Tex>{`${show(areas[level]!)}\\ \\text{${unit}}^2`}</Tex>
          </p>
          <div>
            <div className="flex justify-between font-semibold">
              <span>{t('precision')}</span>
              <span>
                {score.toFixed(1)}% <span className="text-muted">({percent((100 * (areas[level]! - a.area_px2)) / a.area_px2)})</span>
              </span>
            </div>
            <div className="mt-1 h-5 border-2 border-line p-0.5" role="meter" aria-label={t('precision')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(score)}>
              <div className="bar h-full" style={{ width: `${score}%` }} />
            </div>
          </div>
        </div>
        <p className="mt-2 text-sm text-muted">
          {t('precisionNote')} ({int(a.area_px2)} px²).
        </p>

        <Challenge key={level} level={level} done={game.quiz[level]} onDone={(points) => onQuiz(level, points)} />

        {level < 3 && (
          <div className="mt-5 text-center">
            <button className="btn-main text-lg" onClick={() => setLevel(level + 1)}>
              {t('nextLevel')}: {LEVELS[level + 1]!.name}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

function Dial({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max: number; onChange: (n: number) => void
}) {
  return (
    <label className="flex w-full max-w-md items-center gap-3">
      <span className="shrink-0 font-semibold">{label}</span>
      <input type="range" className="h-11 w-full" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="w-14 shrink-0 text-right font-pixel text-4xl leading-none">{value}</span>
    </label>
  )
}

function Challenge({ level, done, onDone }: { level: number; done: number | undefined; onDone: (points: number) => void }) {
  const quiz = QUIZZES[level]!
  const [wrong, setWrong] = useState<number[]>([])
  const solved = done !== undefined
  return (
    <fieldset className="mt-6 border-t-2 border-line pt-4">
      <legend className="sr-only">{t('challenge')}</legend>
      <p className="flex items-center gap-2 text-lg font-semibold">
        <PixelIcon name="star" className="size-6 text-region" />
        {quiz.question}
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {quiz.options.map((option, i) => {
          const right = solved && i === quiz.right
          const missed = wrong.includes(i)
          return (
            <button
              key={option}
              disabled={solved || missed}
              onClick={() => (i === quiz.right ? onDone(wrong.length ? 50 : 100) : setWrong([...wrong, i]))}
              className={`min-h-14 border-2 px-3 py-2 text-left disabled:cursor-default ${
                right ? 'border-region bg-region font-semibold text-on-region' : missed ? 'border-line text-muted line-through' : 'border-line hover:border-region disabled:text-muted'
              }`}
            >
              {option}
            </button>
          )
        })}
      </div>
      <p className="mt-2 min-h-6" role="status">
        {solved ? (
          <>
            <b className="font-pixel text-2xl font-normal">+{done}</b> {quiz.why}
          </>
        ) : (
          wrong.length > 0 && t('tryAgain')
        )}
      </p>
    </fieldset>
  )
}
