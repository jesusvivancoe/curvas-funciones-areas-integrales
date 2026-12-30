import { lazy, Suspense, useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import { Editor, type Selection } from './components/Editor'
import { Guess } from './components/Guess'
import { Header } from './components/Header'
import { Home } from './components/Home'
import { Steps } from './components/Steps'
import { analyze, ApiError, checkFile, getExampleFile, segment } from './lib/api'
import { guessPoints, newGame, total, type Game } from './lib/game'
import { loadImage } from './lib/mask'
import { errorText, t } from './lib/texts'
import type { Analysis, Example, Scale, Segmentation } from './lib/types'

const Result = lazy(() => import('./components/Result'))

interface Job {
  file: File
  url: string
  segmentation: Segmentation
  /** Known only for the bundled examples. */
  trueArea: number | null
  scale: Scale | null
}

const codeOf = (e: unknown) => (e instanceof ApiError ? e.code : 'internal')

/** Lets the person select by hand when the automatic proposal finds nothing. */
async function emptyProposal(url: string): Promise<Segmentation> {
  const img = await loadImage(url).catch(() => {
    throw new ApiError('corrupt_image')
  })
  const [w, h] = [img.naturalWidth, img.naturalHeight]
  const f = Math.min(1, 1000 / Math.max(w, h))
  const width = Math.max(1, Math.round(w * f))
  const height = Math.max(1, Math.round(h * f))
  return {
    method: 'manual', width, height, mask: '', regions: [], warnings: [],
    image: { width: w, height: h, format: '', working_width: width, working_height: height },
  }
}

export default function App() {
  const input = useRef<HTMLInputElement>(null)
  const [job, setJob] = useState<Job | null>(null)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [result, setResult] = useState<Analysis | null>(null)
  const [work, setWork] = useState<'segmenting' | 'calculating' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [game, setGame] = useState<Game>(newGame)
  /** undefined: not asked yet for this photo. null: skipped. */
  const [guess, setGuess] = useState<{ value: number; points: number } | null | undefined>()
  const [dropping, setDropping] = useState(false)

  const home = useCallback(() => {
    setJob((old) => {
      if (old) URL.revokeObjectURL(old.url)
      return null
    })
    setSelection(null)
    setResult(null)
    setError(null)
  }, [])

  const run = useCallback(
    async <T,>(kind: 'segmenting' | 'calculating', task: () => Promise<T>): Promise<T | null> => {
      setError(null)
      setWork(kind)
      try {
        return await task()
      } catch (e) {
        setError(codeOf(e))
        return null
      } finally {
        setWork(null)
      }
    },
    [],
  )

  const start = useCallback(
    (get: () => File | Promise<File>, example?: Example) =>
      run('segmenting', async () => {
        const file = await get()
        checkFile(file)
        const url = URL.createObjectURL(file)
        try {
          const segmentation = await segment(file).catch((e: unknown) => {
            if (codeOf(e) !== 'nothing_found') throw e
            setError('nothing_found')
            return emptyProposal(url)
          })
          setSelection(null)
          setResult(null)
          setGuess(undefined)
          setJob((old) => {
            if (old) URL.revokeObjectURL(old.url)
            return {
              file, url, segmentation,
              trueArea: example?.true_area_px2 ?? null,
              scale: example?.scale ?? null,
            }
          })
          window.scrollTo({ top: 0 })
        } catch (e) {
          URL.revokeObjectURL(url)
          throw e
        }
      }),
    [run],
  )

  const calculate = (file: File, s: Selection, degree: number | null) =>
    run('calculating', async () => {
      const r = await analyze(file, { mask: s.mask, scale: s.scale, degree })
      setSelection(s)
      setResult(r)
    })

  const pick = () => input.current?.click()

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDropping(false)
    const file = e.dataTransfer.files[0]
    if (file && !work) void start(() => file)
  }

  return (
    <div
      className="min-h-dvh"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setDropping(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false)
      }}
      onDrop={onDrop}
    >
      <Header onHome={home} points={total(game)}>
        <Steps
          current={!job ? 0 : result ? 2 : 1}
          onGo={(step) => (step === 0 ? home() : setResult(null))}
        />
      </Header>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        aria-label={t('cta')}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = '' // so the same file can be chosen again
          if (file) void start(() => file)
        }}
      />

      {error && (
        <div role="alert" className="sticky top-0 z-20 bg-ground">
          <div className="mx-auto flex max-w-3xl items-center gap-4 px-5 py-2">
            <p className="grow font-semibold text-danger">{errorText(error)}</p>
            <button className="btn-text w-11 shrink-0" onClick={() => setError(null)} aria-label={t('dismiss')}>
              <svg viewBox="0 0 20 20" className="size-4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
                <path d="M4 4l12 12M16 4 4 16" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {!job && <Home onPick={pick} onExample={(e) => void start(() => getExampleFile(e), e)} />}
      {job && !result && (
        <Editor
          key={job.url}
          imageUrl={job.url}
          segmentation={job.segmentation}
          initial={{ canvas: selection?.canvas ?? null, scale: selection ? selection.scale : job.scale }}
          busy={work !== null}
          onRect={(rect) => run('segmenting', () => segment(job.file, rect))}
          onCalculate={(s) =>
            void calculate(job.file, s, null).then(() => window.scrollTo({ top: 0 }))
          }
          onEmpty={() => setError('empty_selection')}
        />
      )}
      {job && result && guess === undefined && (
        <Guess
          a={result}
          imageUrl={job.url}
          onDone={(value) => {
            window.scrollTo({ top: 0 })
            if (value === null) return setGuess(null)
            const real = (100 * result.area_px2) / (result.image.width * result.image.height)
            const points = guessPoints(value, real)
            setGuess({ value, points })
            setGame((g) => ({ ...g, guess: Math.max(g.guess, points) }))
          }}
        />
      )}
      {job && result && selection && guess !== undefined && (
        <Suspense fallback={null}>
          <Result
            a={result}
            imageUrl={job.url}
            trueArea={job.trueArea}
            busy={work !== null}
            game={game}
            guess={guess}
            onQuiz={(level, points) =>
              setGame((g) => ({ ...g, quiz: { ...g.quiz, [level]: points } }))
            }
            onDegree={(d) => void calculate(job.file, selection, d)}
            onFigure={async () => {
              const r = await run('calculating', () =>
                analyze(job.file, {
                  mask: selection.mask, scale: selection.scale,
                  degree: result.integral.degree, figure: true,
                }),
              )
              return r?.figure ?? null
            }}
            onAdjust={() => setResult(null)}
            onOther={pick}
          />
        </Suspense>
      )}

      {work && <Working label={t(work)} />}
      {dropping && (
        <div className="pointer-events-none fixed inset-3 z-30 grid place-items-center border-4 border-dashed border-accent bg-ground/85">
          <p className="font-pixel text-3xl">{t('dropNow')}</p>
        </div>
      )}
    </div>
  )
}

function Working({ label }: { label: string }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 6000)
    return () => clearTimeout(id)
  }, [])
  return (
    <div role="status" className="fixed inset-0 z-20 grid place-items-center bg-ground/85 p-4">
      <div className="max-w-sm text-center">
        <div className="mx-auto flex h-10 items-end justify-center gap-1" aria-hidden>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i} className="strip-loader w-2.5 bg-region" style={{ animationDelay: `${i * 0.12}s` }} />
          ))}
        </div>
        <p className="mt-4 font-semibold">{label}</p>
        {slow && <p className="mt-1 text-sm text-muted">{t('waking')}</p>}
      </div>
    </div>
  )
}
