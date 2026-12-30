import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { QUIZZES, type Game } from '../lib/game'
import { precision, TECHNIQUES } from '../lib/techniques'
import { t } from '../lib/texts'
import type { Analysis } from '../lib/types'
import { Board } from './Board'
import { PixelIcon } from './PixelIcon'

const SHAPES = {
  rectangle: 'un rectángulo',
  circle: 'un círculo',
  ellipse: 'una elipse',
  triangle: 'un triángulo',
}

export function Levels({
  a,
  imageUrl,
  game,
  onQuiz,
  children,
}: {
  a: Analysis
  imageUrl: string
  game: Game
  onQuiz: (level: number, points: number) => void
  /** The final answer, shown beside the picture with every technique. */
  children: ReactNode
}) {
  const [level, setLevel] = useState(0)
  const { classic, analytic } = a.journey
  const best = [classic.area, analytic.area, a.integral.area, a.area_px2]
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
  const now = TECHNIQUES[level]!

  const onKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    const next = (level + step + 4) % 4
    setLevel(next)
    document.getElementById(`level-${next}`)?.focus()
  }

  return (
    <section aria-labelledby="levels">
      <h1 id="levels" className="text-center text-3xl sm:text-4xl">
        {t('levelsTitle')}
      </h1>
      <div
        role="tablist"
        aria-labelledby="levels"
        className="mt-4 grid grid-cols-4 gap-1.5 sm:gap-3"
        onKeyDown={onKey}
      >
        {TECHNIQUES.map((l, i) => (
          <button
            key={l.name}
            id={`level-${i}`}
            role="tab"
            aria-selected={level === i}
            aria-controls="level"
            tabIndex={level === i ? 0 : -1}
            onClick={() => setLevel(i)}
            className="tile flex flex-col items-center gap-1.5 px-1 py-3 text-center lg:flex-row lg:justify-center lg:gap-3 lg:py-2 aria-selected:border-region aria-selected:bg-region aria-selected:text-on-region"
          >
            <PixelIcon name={l.icon} className="size-8 sm:size-10" />
            <span className="text-xs leading-tight font-semibold sm:text-base">{l.name}</span>
            <span className="font-pixel text-xl leading-none sm:text-3xl">
              {i < 3
                ? `${precision(best[i]!, a.area_px2).toFixed(i < 2 ? 0 : 1)}%`
                : t('reference')}
            </span>
          </button>
        ))}
      </div>

      <div
        id="level"
        role="tabpanel"
        aria-labelledby={`level-${level}`}
        className="tile mt-3 p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-6">
          <h2 className="text-2xl sm:text-3xl">
            Nivel {level + 1}: {now.name}
          </h2>
          <span className="text-muted">{now.era}</span>
        </div>
        <p className="mt-2 text-lg">{texts[level]}</p>

        <div className="mt-4">
          <Board a={a} imageUrl={imageUrl} level={level}>
            {children}
          </Board>
        </div>
        <p className="mt-3 text-sm text-muted">{t('precisionNote')}</p>

        <Challenge
          key={level}
          level={level}
          done={game.quiz[level]}
          onDone={(points) => onQuiz(level, points)}
        />

        {level < 3 && (
          <div className="mt-5 text-center">
            <button className="btn-main text-lg" onClick={() => setLevel(level + 1)}>
              {t('nextLevel')}: {TECHNIQUES[level + 1]!.name}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

function Challenge({
  level,
  done,
  onDone,
}: {
  level: number
  done: number | undefined
  onDone: (points: number) => void
}) {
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
              onClick={() =>
                i === quiz.right ? onDone(wrong.length ? 50 : 100) : setWrong([...wrong, i])
              }
              className={`min-h-14 border-2 px-3 py-2 text-left disabled:cursor-default ${
                right
                  ? 'border-region bg-region font-semibold text-on-region'
                  : missed
                    ? 'border-line text-muted line-through'
                    : 'border-line hover:border-region disabled:text-muted'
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
