import { useMemo, useState, type PointerEvent } from 'react'
import { int, ticks } from '../lib/format'
import { makePixels } from '../lib/pixels'
import { height, makeStrips } from '../lib/strips'
import { t } from '../lib/texts'
import type { Analysis } from '../lib/types'
import { useWidth } from '../lib/useWidth'
import { Tex } from './Tex'

export type PlaneView =
  | { kind: 'plain' | 'classic' | 'analytic' | 'curves' }
  | { kind: 'strips' | 'pixels'; n: number }

/** The measured region on a coordinate plane. Everything drawn comes from the analysis. */
export function RegionPlane({ a, imageUrl, view: mode, whole = false, compact = false }: {
  a: Analysis
  imageUrl: string
  view: PlaneView
  /** Show the entire photo instead of the region. */
  whole?: boolean
  /** Lower, for small places. */
  compact?: boolean
}) {
  const [ref, width] = useWidth<HTMLDivElement>(720)
  const [hover, setHover] = useState<number | null>(null)

  const W = a.image.width
  const H = a.image.height
  const view = useMemo(() => {
    if (whole) return { x0: 0, x1: W, y0: 0, y1: H }
    // Room for the classic figure too, so the drawing does not jump between levels.
    const figure = a.journey.classic.points
    const xs = [...a.region.x, ...figure.map((p) => p[0])]
    const ys = [...a.region.y, ...figure.map((p) => p[1])]
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const pad = 0.05 * Math.max(x1 - x0, y1 - y0)
    return { x0: x0 - pad, x1: x1 + pad, y0: y0 - pad, y1: y1 + pad }
  }, [a, W, H, whole])

  const M = whole
    ? { left: 0, right: 0, top: 0, bottom: 0 }
    : { left: 52, right: 14, top: 14, bottom: 40 }

  // Same scale on both axes: areas on screen must be true to the photo.
  const maxHeight = Math.max(compact ? 230 : 300, Math.min(whole ? 420 : compact ? 270 : 480, width * 0.95))
  const k = Math.min(
    (width - M.left - M.right) / (view.x1 - view.x0),
    (maxHeight - M.top - M.bottom) / (view.y1 - view.y0),
  )
  const plotW = (view.x1 - view.x0) * k
  const plotH = (view.y1 - view.y0) * k
  const left = M.left + (width - M.left - M.right - plotW) / 2
  const X = (x: number) => left + (x - view.x0) * k
  const Y = (y: number) => M.top + (view.y1 - y) * k

  const strips = useMemo(
    () => (mode.kind === 'strips' ? makeStrips(a.slices, mode.n) : []),
    [a, mode],
  )
  const pixels = useMemo(
    () => (mode.kind === 'pixels' ? makePixels(a.slices, mode.n, ...a.region.y) : null),
    [a, mode],
  )
  const draw = (points: [number, number][]) =>
    'M' + points.map(([x, y]) => `${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('L') + 'Z'
  const outline = a.contours
    .map((c) => 'M' + c.map(([x, y]) => `${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('L') + 'Z')
    .join('')
  const alongX = a.integral.axis === 'x'
  const curve = (ts: number[], vs: number[]) =>
    ts
      .map((s, i) => {
        const v = vs[i] ?? 0
        const [x, y] = alongX ? [s, v] : [v, s]
        return `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`
      })
      .join('')
  const limits = [...new Set(a.integral.pieces.flatMap((p) => [p.a, p.b]))]

  const column = hover === null ? -1 : Math.floor((hover - a.slices.x0) / a.slices.dx)
  const runs = a.slices.runs[column]
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const x = view.x0 + (e.clientX - box.left - left) / k
    setHover(x >= a.region.x[0] && x < a.region.x[1] ? x : null)
  }
  const count = Math.max(3, plotW / 85)

  return (
    <figure className="min-w-0">
      <div ref={ref} className="overflow-hidden">
        <svg
          width={width}
          height={plotH + M.top + M.bottom}
          role="img"
          aria-label={t('graphLabel')}
          className="block touch-pan-y"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <clipPath id="plot">
              <rect x={left} y={M.top} width={plotW} height={plotH} />
            </clipPath>
          </defs>
          {!whole && (
          <g fontSize={14} fontFamily="var(--font-serif)" fill="var(--muted)" stroke="var(--grid)">
            {ticks(view.x0, view.x1, count).map((v) => (
              <g key={v}>
                <line x1={X(v)} x2={X(v)} y1={M.top} y2={M.top + plotH} />
                <text x={X(v)} y={M.top + plotH + 16} textAnchor="middle" stroke="none">
                  {v}
                </text>
              </g>
            ))}
            {ticks(view.y0, view.y1, Math.max(3, plotH / 70))
              .filter((v) => Y(v) > M.top + 16)
              .map((v) => (
              <g key={v}>
                <line x1={left} x2={left + plotW} y1={Y(v)} y2={Y(v)} />
                <text x={left - 7} y={Y(v) + 4} textAnchor="end" stroke="none">
                  {v}
                </text>
              </g>
            ))}
            <g stroke="none" fontFamily="var(--font-serif)" fontStyle="italic" fontSize={15}>
              <text x={left + plotW} y={M.top + plotH + 30} textAnchor="end">
                x (px)
              </text>
              <text x={left - 7} y={M.top + 4} textAnchor="end">
                y
              </text>
            </g>
          </g>
          )}
          <g clipPath="url(#plot)">
            <image
                href={imageUrl}
                x={X(0)}
                y={Y(H)}
                width={W * k}
                height={H * k}
                opacity={mode.kind === 'plain' ? 1 : 0.8}
                preserveAspectRatio="none"
              />
            {mode.kind === 'strips' && (
              <g fill="var(--region)" fillOpacity={0.6} stroke="var(--panel)" data-layer="strips">
                {strips.flatMap((s, i) =>
                  s.runs.map(([lo, hi]) => (
                    <rect
                      key={`${i}-${lo}`}
                      x={X(s.x)}
                      y={Y(hi)}
                      width={s.width * k}
                      height={(hi - lo) * k}
                      strokeWidth={s.width * k > 5 ? 1.5 : 0}
                    />
                  )),
                )}
              </g>
            )}
            {pixels && (
              <path
                data-layer="pixels"
                data-cells={pixels.cells.length}
                fill="var(--region)"
                fillOpacity={0.75}
                stroke="var(--panel)"
                strokeWidth={pixels.size * k > 5 ? 1.2 : 0}
                d={pixels.cells
                  .map(([x, y]) => {
                    const c = pixels.size * k
                    return `M${X(x).toFixed(1)} ${Y(y + pixels.size).toFixed(1)}h${c.toFixed(1)}v${c.toFixed(1)}h-${c.toFixed(1)}z`
                  })
                  .join('')}
              />
            )}
            {(mode.kind === 'plain' || mode.kind === 'curves') && (
              <path d={outline} fill="var(--region)" fillOpacity={0.45} fillRule="evenodd" />
            )}
            {mode.kind === 'classic' && (
              <path data-layer="classic" d={draw(a.journey.classic.points)} fill="var(--region)" fillOpacity={0.4} stroke="var(--region)" strokeWidth={3} />
            )}
            {mode.kind === 'analytic' && (
              <g data-layer="analytic">
                <path d={a.journey.analytic.polygons.map(draw).join('')} fill="var(--region)" fillOpacity={0.4} fillRule="evenodd" stroke="var(--upper)" strokeWidth={3} />
                {a.journey.analytic.polygons.flatMap((p, i) =>
                  p.slice(1).map(([x, y], j) => (
                    <rect key={`${i}-${j}`} x={X(x) - 5} y={Y(y) - 5} width={10} height={10} fill="var(--lower)" stroke="var(--panel)" strokeWidth={2} />
                  )),
                )}
              </g>
            )}
            <path d={outline} fill="none" stroke="var(--ink)" strokeWidth={1.25} data-layer="outline" />
            {mode.kind === 'curves' && (
              <g data-layer="curves" fill="none" strokeWidth={2.5} strokeLinejoin="round">
                {limits.map((v) =>
                  alongX ? (
                    <line key={v} x1={X(v)} x2={X(v)} y1={M.top} y2={M.top + plotH} stroke="var(--ink)" strokeWidth={1} strokeDasharray="5 4" />
                  ) : (
                    <line key={v} x1={left} x2={left + plotW} y1={Y(v)} y2={Y(v)} stroke="var(--ink)" strokeWidth={1} strokeDasharray="5 4" />
                  ),
                )}
                {a.integral.pieces.map((p, i) => (
                  <g key={i}>
                    <path d={curve(p.samples.t, p.samples.upper)} stroke="var(--upper)" />
                    <path d={curve(p.samples.t, p.samples.lower)} stroke="var(--lower)" />
                  </g>
                ))}
              </g>
            )}
            {(mode.kind === 'curves' || mode.kind === 'strips') && hover !== null && runs && (
              <g pointerEvents="none">
                <line x1={X(hover)} x2={X(hover)} y1={M.top} y2={M.top + plotH} stroke="var(--muted)" />
                {runs.map(([lo, hi]) => (
                  <line key={lo} x1={X(hover)} x2={X(hover)} y1={Y(lo)} y2={Y(hi)} stroke="var(--ink)" strokeWidth={4} />
                ))}
              </g>
            )}
          </g>
        </svg>
      </div>
      {(mode.kind === 'curves' || mode.kind === 'strips') && (
        <figcaption className="flex min-h-8 flex-wrap items-center justify-center gap-x-6">
          {hover !== null && runs ? (
            <span data-testid="readout">
              <Tex>{`x = ${Math.round(hover)}`}</Tex>, {t('slice')} {int(height(runs))} px
            </span>
          ) : (
            mode.kind === 'curves' && (
              <>
                <LegendItem color="var(--upper)" label={alongX ? 'f(x)' : 'r(y)'} />
                <LegendItem color="var(--lower)" label={alongX ? 'g(x)' : 'l(y)'} />
              </>
            )
          )}
        </figcaption>
      )}
    </figure>
  )
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <svg width="22" height="6" aria-hidden>
        <line x1="0" x2="22" y1="3" y2="3" stroke={color} strokeWidth={3} />
      </svg>
      <Tex>{label}</Tex>
    </span>
  )
}
