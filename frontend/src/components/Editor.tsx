import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { useI18n, type Key } from '../lib/i18n'
import {
  blankMask,
  contains,
  context,
  copyMask,
  isEmpty,
  loadImage,
  maskFromPng,
  maskToPng,
} from '../lib/mask'
import type { Region, Scale, Segmentation, Unit } from '../lib/types'
import { Warnings } from './Warnings'

export type Tool = 'pick' | 'rect' | 'trace' | 'paint' | 'erase' | 'scale'
type Point = [number, number]

const TOOLS: { id: Tool; label: Key; hint: Key }[] = [
  { id: 'pick', label: 'toolPick', hint: 'toolPickHint' },
  { id: 'rect', label: 'toolRect', hint: 'toolRectHint' },
  { id: 'trace', label: 'toolTrace', hint: 'toolTraceHint' },
  { id: 'paint', label: 'toolPaint', hint: 'toolPaintHint' },
  { id: 'erase', label: 'toolErase', hint: 'toolEraseHint' },
  { id: 'scale', label: 'toolScale', hint: 'toolScaleHint' },
]
const PRESETS: { id: string; label: Key; length: number; unit: Unit }[] = [
  { id: 'card', label: 'presetCard', length: 8.56, unit: 'cm' },
  { id: 'a4l', label: 'presetA4l', length: 29.7, unit: 'cm' },
  { id: 'a4s', label: 'presetA4s', length: 21, unit: 'cm' },
]
const UNITS: Unit[] = ['mm', 'cm', 'm', 'in']
const HISTORY = 20

export interface Selection {
  mask: Blob
  /** Kept so that coming back to the editor does not lose the corrections. */
  canvas: HTMLCanvasElement
  scale: Scale | null
}

interface Props {
  imageUrl: string
  segmentation: Segmentation
  initial: { canvas: HTMLCanvasElement | null; scale: Scale | null }
  busy: boolean
  onRect: (rect: number[]) => Promise<Segmentation | null>
  onCalculate: (s: Selection) => void
  onEmpty: () => void
  onOther: () => void
}

export function Editor({
  imageUrl, segmentation, initial, busy, onRect, onCalculate, onEmpty, onOther,
}: Props) {
  const { t } = useI18n()
  const { width, height } = segmentation
  const view = useRef<HTMLCanvasElement>(null)
  const photo = useRef<HTMLImageElement | null>(null)
  const mask = useRef<HTMLCanvasElement | null>(null)
  const original = useRef<HTMLCanvasElement | null>(null)
  const regions = useRef<{ region: Region; canvas: HTMLCanvasElement }[]>([])
  const history = useRef<HTMLCanvasElement[]>([])
  const drag = useRef<Point[] | null>(null)

  const [ready, setReady] = useState(false)
  const [tool, setTool] = useState<Tool>(segmentation.regions.length > 1 ? 'pick' : 'paint')
  const [brush, setBrush] = useState(Math.max(8, Math.round(Math.max(width, height) / 35)))
  const [line, setLine] = useState<Omit<Scale, 'length' | 'unit'> | null>(initial.scale)
  const [length, setLength] = useState(initial.scale ? String(initial.scale.length) : '')
  const [unit, setUnit] = useState<Unit>(initial.scale?.unit ?? 'cm')
  const [undoCount, setUndoCount] = useState(0)
  const [share, setShare] = useState(0)

  const lengthValue = Number(length.replace(',', '.'))
  const scaleBad = line !== null && !(lengthValue > 0 && lengthValue <= 1e6)

  const draw = useCallback(() => {
    const canvas = view.current
    const m = mask.current
    if (!canvas || !m || !photo.current) return
    const ctx = context(canvas)
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(photo.current, 0, 0, width, height)
    // Dim everything, then bring the selection back in yellow.
    const layer = copyMask(m)
    const l = context(layer)
    l.globalCompositeOperation = 'source-out'
    l.fillStyle = 'rgba(11,37,69,0.42)'
    l.fillRect(0, 0, width, height)
    ctx.drawImage(layer, 0, 0)
    const tint = copyMask(m)
    const c = context(tint)
    c.globalCompositeOperation = 'source-in'
    c.fillStyle = 'rgba(242,194,48,0.42)'
    c.fillRect(0, 0, width, height)
    ctx.drawImage(tint, 0, 0)

    const px = width / Math.max(1, canvas.clientWidth || width)
    // Solid rim just outside the selection: visible even on yellow objects.
    const rim = blankMask(width, height)
    const r = context(rim)
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4
      r.drawImage(m, Math.cos(angle) * 2 * px, Math.sin(angle) * 2 * px)
    }
    r.globalCompositeOperation = 'source-in'
    r.fillStyle = '#ffe27a'
    r.fillRect(0, 0, width, height)
    r.globalCompositeOperation = 'destination-out'
    r.drawImage(m, 0, 0)
    ctx.drawImage(rim, 0, 0)
    const stroke = (path: Point[], color: string, w: number, dash: number[] = []) => {
      ctx.beginPath()
      path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.lineWidth = w * px
      ctx.strokeStyle = color
      ctx.setLineDash(dash.map((d) => d * px))
      ctx.stroke()
      ctx.setLineDash([])
    }
    const d = drag.current
    const first = d?.[0]
    const last = d?.at(-1)
    if (d && first && last && tool === 'rect') {
      const box: Point[] = [first, [last[0], first[1]], last, [first[0], last[1]], first]
      stroke(box, '#0b2545', 4)
      stroke(box, '#ffffff', 2, [8, 6])
    }
    if (d && tool === 'trace') {
      stroke(d, '#0b2545', 4)
      stroke(d, '#ffffff', 2)
    }
    const s =
      tool === 'scale' && first && last
        ? { x0: first[0] / width, y0: first[1] / height, x1: last[0] / width, y1: last[1] / height }
        : line
    if (s) {
      const ends: Point[] = [[s.x0 * width, s.y0 * height], [s.x1 * width, s.y1 * height]]
      stroke(ends, '#ffffff', 6)
      stroke(ends, '#d1432f', 3)
      for (const [x, y] of ends) {
        ctx.beginPath()
        ctx.arc(x, y, 6 * px, 0, 7)
        ctx.fillStyle = '#ffffff'
        ctx.fill()
        ctx.lineWidth = 3 * px
        ctx.strokeStyle = '#d1432f'
        ctx.stroke()
      }
    }
  }, [height, line, tool, width])

  const refresh = useCallback(() => {
    const m = mask.current
    if (!m) return
    // A small copy is enough to report the share of the photo that is selected.
    const small = blankMask(100, 100)
    const ctx = context(small)
    ctx.drawImage(m, 0, 0, 100, 100)
    const { data } = ctx.getImageData(0, 0, 100, 100)
    let sum = 0
    for (let i = 3; i < data.length; i += 4) sum += data[i] ?? 0
    setShare(sum / 255 / 100)
    draw()
  }, [draw])

  // Load the photo and the proposed masks once per segmentation.
  const { canvas: startCanvas } = initial
  useEffect(() => {
    let alive = true
    void (async () => {
      const [img, proposed, ...parts] = await Promise.all([
        loadImage(imageUrl),
        segmentation.mask ? maskFromPng(segmentation.mask) : blankMask(width, height),
        ...segmentation.regions.map((r) => maskFromPng(r.mask)),
      ])
      if (!alive) return
      photo.current = img
      original.current = proposed
      mask.current = startCanvas ? copyMask(startCanvas) : copyMask(proposed)
      regions.current = segmentation.regions.flatMap((region, i) => {
        const canvas = parts[i]
        return canvas ? [{ region, canvas }] : []
      })
      setReady(true)
    })()
    return () => {
      alive = false
    }
  }, [imageUrl, segmentation, startCanvas, width, height])

  useEffect(() => {
    if (ready) refresh()
  }, [ready, refresh])

  const remember = () => {
    if (!mask.current) return
    history.current = [...history.current.slice(1 - HISTORY), copyMask(mask.current)]
    setUndoCount(history.current.length)
  }
  const undo = () => {
    const previous = history.current.pop()
    if (!previous) return
    mask.current = previous
    setUndoCount(history.current.length)
    refresh()
  }
  const replace = (next: HTMLCanvasElement) => {
    remember()
    mask.current = next
    refresh()
  }

  const at = (e: PointerEvent<HTMLCanvasElement>): Point => {
    const r = e.currentTarget.getBoundingClientRect()
    const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v))
    return [
      clamp(((e.clientX - r.left) / r.width) * width, width),
      clamp(((e.clientY - r.top) / r.height) * height, height),
    ]
  }

  const toggleRegion = (canvas: HTMLCanvasElement, region: Region) => {
    if (!mask.current) return
    remember()
    const ctx = context(mask.current)
    const inside = share > 0 && regionSelected(mask.current, canvas, region)
    ctx.globalCompositeOperation = inside ? 'destination-out' : 'source-over'
    ctx.drawImage(canvas, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    refresh()
  }

  const paint = (from: Point, to: Point) => {
    if (!mask.current) return
    const ctx = context(mask.current)
    ctx.globalCompositeOperation = tool === 'erase' ? 'destination-out' : 'source-over'
    ctx.lineCap = 'round'
    ctx.lineWidth = brush
    ctx.strokeStyle = '#fff'
    ctx.beginPath()
    ctx.moveTo(...from)
    ctx.lineTo(to[0] + 0.01, to[1])
    ctx.stroke()
    ctx.globalCompositeOperation = 'source-over'
  }

  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (busy || !ready || e.button !== 0) return
    const p = at(e)
    if (tool === 'pick') {
      const hit = regions.current.find((r) =>
        contains(r.canvas, Math.min(p[0], width - 1), Math.min(p[1], height - 1)),
      )
      if (hit) toggleRegion(hit.canvas, hit.region)
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = [p]
    if (tool === 'paint' || tool === 'erase') {
      remember()
      paint(p, p)
    }
    draw()
  }

  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current
    const last = d?.at(-1)
    if (!d || !last) return
    const p = at(e)
    if (tool === 'paint' || tool === 'erase') paint(last, p)
    d.push(p)
    draw()
  }

  const up = async () => {
    const d = drag.current
    drag.current = null
    const first = d?.[0]
    const last = d?.at(-1)
    if (!d || !first || !last) return
    const far = Math.hypot(last[0] - first[0], last[1] - first[1])
    const minimum = Math.max(width, height) * 0.015
    if (tool === 'trace' && d.length > 5) {
      const next = blankMask(width, height)
      const ctx = context(next)
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      d.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.closePath()
      ctx.fill()
      if (!isEmpty(next)) return replace(next)
    }
    if (tool === 'scale' && far > minimum) {
      setLine({ x0: first[0] / width, y0: first[1] / height, x1: last[0] / width, y1: last[1] / height })
      return
    }
    if (tool === 'rect' && far > minimum) {
      draw()
      const found = await onRect([
        first[0] / width, first[1] / height, last[0] / width, last[1] / height,
      ])
      if (found) return replace(await maskFromPng(found.mask))
    }
    refresh()
  }

  const calculate = async () => {
    const m = mask.current
    if (!m) return
    if (isEmpty(m)) return onEmpty()
    onCalculate({
      mask: await maskToPng(m),
      canvas: copyMask(m),
      scale: line ? { ...line, length: lengthValue, unit } : null,
    })
  }

  const hint = TOOLS.find((x) => x.id === tool)?.hint
  const available = useMemo(
    () => TOOLS.filter((x) => x.id !== 'pick' || segmentation.regions.length > 0),
    [segmentation],
  )

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl sm:text-4xl">{t('checkTitle')}</h1>
      <p className="mt-2 max-w-[65ch] text-muted">{t('checkText')}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <div role="radiogroup" aria-label={t('tools')} className="flex flex-wrap gap-1.5">
            {available.map((x) => (
              <label
                key={x.id}
                className="btn cursor-pointer border border-line bg-surface px-3 text-sm has-checked:border-accent has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-upper"
              >
                <input
                  type="radio"
                  name="tool"
                  className="sr-only"
                  checked={tool === x.id}
                  onChange={() => setTool(x.id)}
                />
                {t(x.label)}
              </label>
            ))}
          </div>
          <div className="mt-2 flex min-h-11 flex-wrap items-center gap-x-6 text-sm">
            <p className="text-muted">{hint && t(hint)}</p>
            {(tool === 'paint' || tool === 'erase') && (
              <label className="flex items-center gap-3">
                {t('brush')}
                <input
                  type="range"
                  min={4}
                  max={120}
                  value={brush}
                  onChange={(e) => setBrush(Number(e.target.value))}
                />
              </label>
            )}
          </div>
          <div className="graph-paper flex justify-center border border-line">
            <canvas
              ref={view}
              width={width}
              height={height}
              role="img"
              aria-label={t('canvasLabel')}
              data-ready={ready}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={() => void up()}
              onPointerCancel={() => void up()}
              className={`block max-h-[72vh] max-w-full touch-none ${tool === 'pick' ? 'cursor-pointer' : 'cursor-crosshair'}`}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button className="btn-quiet" onClick={undo} disabled={!undoCount || busy}>
              {t('undo')}
            </button>
            <button
              className="btn-quiet"
              disabled={!ready || busy}
              onClick={() => original.current && replace(copyMask(original.current))}
            >
              {t('reset')}
            </button>
            <button
              className="btn-quiet"
              disabled={!ready || busy}
              onClick={() => replace(blankMask(width, height))}
            >
              {t('clear')}
            </button>
            <p className="ml-auto text-sm text-muted" data-testid="share">
              {t('selected')}: {share.toFixed(1)} % {t('ofPhoto')}
            </p>
          </div>
        </div>

        <aside className="space-y-6">
          <Warnings items={segmentation.warnings} />
          <section className="panel p-4">
            <h2 className="text-xl">{t('scaleTitle')}</h2>
            {line ? (
              <div className="mt-3 space-y-3 text-sm">
                <label className="block">
                  {t('scalePreset')}
                  <select
                    className="field mt-1 w-full"
                    value={
                      PRESETS.find((p) => p.length === lengthValue && p.unit === unit)?.id ?? ''
                    }
                    onChange={(e) => {
                      const p = PRESETS.find((x) => x.id === e.target.value)
                      if (p) {
                        setLength(String(p.length))
                        setUnit(p.unit)
                      }
                    }}
                  >
                    <option value="">{t('presetNone')}</option>
                    {PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {t(p.label)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-[1fr_5rem] gap-2">
                  <label>
                    {t('scaleLength')}
                    <input
                      className="field mt-1 w-full"
                      inputMode="decimal"
                      value={length}
                      aria-invalid={scaleBad}
                      aria-describedby={scaleBad ? 'scale-bad' : undefined}
                      onChange={(e) => setLength(e.target.value)}
                    />
                  </label>
                  <label>
                    {t('scaleUnit')}
                    <select
                      className="field mt-1 w-full"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value as Unit)}
                    >
                      {UNITS.map((u) => (
                        <option key={u}>{u}</option>
                      ))}
                    </select>
                  </label>
                </div>
                {scaleBad && (
                  <p id="scale-bad" className="text-danger">
                    {t('scaleInvalid')}
                  </p>
                )}
                <button
                  className="btn-quiet w-full"
                  onClick={() => {
                    setLine(null)
                    setLength('')
                  }}
                >
                  {t('scaleRemove')}
                </button>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted">{t('scaleNone')}</p>
            )}
          </section>
          <div className="space-y-2">
            <button
              className="btn-main w-full"
              disabled={!ready || busy || scaleBad}
              onClick={() => void calculate()}
            >
              {t('calculate')}
            </button>
            <button className="btn-quiet w-full" onClick={onOther} disabled={busy}>
              {t('otherImage')}
            </button>
          </div>
        </aside>
      </div>
    </main>
  )
}

/** A region counts as selected when most of a sample of its pixels is selected. */
function regionSelected(mask: HTMLCanvasElement, canvas: HTMLCanvasElement, region: Region) {
  const [x0 = 0, y0 = 0, x1 = 1, y1 = 1] = region.bbox
  const w = Math.max(1, x1 - x0)
  const h = Math.max(1, y1 - y0)
  const a = context(mask).getImageData(x0, y0, w, h).data
  const b = context(canvas).getImageData(x0, y0, w, h).data
  let both = 0
  let total = 0
  for (let i = 3; i < b.length; i += 4) {
    if ((b[i] ?? 0) > 127) {
      total++
      if ((a[i] ?? 0) > 127) both++
    }
  }
  return both > total / 2
}
