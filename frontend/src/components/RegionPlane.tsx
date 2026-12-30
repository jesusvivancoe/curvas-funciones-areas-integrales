import { useMemo, useState, type PointerEvent } from 'react'
import { int, ticks } from '../lib/format'
import { useI18n, type Key } from '../lib/i18n'
import { height, makeStrips, stripArea } from '../lib/strips'
import type { Analysis } from '../lib/types'
import { useWidth } from '../lib/useWidth'

type Layer = 'photo' | 'outline' | 'strips' | 'curves'
const LAYERS: [Layer, Key][] = [
  ['photo', 'layerPhoto'],
  ['outline', 'layerOutline'],
  ['strips', 'layerStrips'],
  ['curves', 'layerCurves'],
]
const M = { left: 52, right: 14, top: 14, bottom: 40 }

/** The measured region on a coordinate plane. Everything drawn comes from the analysis. */
export function RegionPlane({ a, imageUrl }: { a: Analysis; imageUrl: string }) {
  const { t } = useI18n()
  const [ref, width] = useWidth<HTMLDivElement>(720)
  const [n, setN] = useState(24)
  const [on, setOn] = useState<Record<Layer, boolean>>({
    photo: true, outline: true, strips: false, curves: true,
  })
  const [hover, setHover] = useState<number | null>(null)

  const W = a.image.width
  const H = a.image.height
  const view = useMemo(() => {
    const [x0, x1] = a.region.x
    const [y0, y1] = a.region.y
    const pad = 0.09 * Math.max(x1 - x0, y1 - y0)
    return {
      x0: Math.max(0, x0 - pad), x1: Math.min(W, x1 + pad),
      y0: Math.max(0, y0 - pad), y1: Math.min(H, y1 + pad),
    }
  }, [a, W, H])

  // Same scale on both axes: areas on screen must be true to the photo.
  const maxHeight = Math.max(300, Math.min(620, width * 0.95))
  const k = Math.min(
    (width - M.left - M.right) / (view.x1 - view.x0),
    (maxHeight - M.top - M.bottom) / (view.y1 - view.y0),
  )
  const plotW = (view.x1 - view.x0) * k
  const plotH = (view.y1 - view.y0) * k
  const left = M.left + (width - M.left - M.right - plotW) / 2
  const X = (x: number) => left + (x - view.x0) * k
  const Y = (y: number) => M.top + (view.y1 - y) * k

  const strips = useMemo(() => makeStrips(a.slices, n), [a, n])
  const sum = useMemo(() => stripArea(strips), [strips])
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
    <section aria-labelledby="graph" className="min-w-0">
      <h2 id="graph" className="text-2xl">
        {t('graphTitle')}
      </h2>
      <div className="mt-3 flex flex-wrap gap-x-5">
        {LAYERS.map(([id, label]) => (
          <label key={id} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4"
              checked={on[id]}
              onChange={() => setOn({ ...on, [id]: !on[id] })}
            />
            {t(label)}
          </label>
        ))}
      </div>
      <div ref={ref} className="panel overflow-hidden">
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
          <g fontSize={12} fill="var(--muted)" stroke="var(--grid)">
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
            <g stroke="none" fontFamily="var(--font-display)" fontStyle="italic" fontSize={15}>
              <text x={left + plotW} y={M.top + plotH + 30} textAnchor="end">
                x (px)
              </text>
              <text x={left - 7} y={M.top + 4} textAnchor="end">
                y
              </text>
            </g>
          </g>
          <g clipPath="url(#plot)">
            {on.photo && (
              <image
                href={imageUrl}
                x={X(0)}
                y={Y(H)}
                width={W * k}
                height={H * k}
                opacity={0.5}
                preserveAspectRatio="none"
              />
            )}
            {on.strips ? (
              <g fill="var(--region)" fillOpacity={0.55} stroke="var(--surface)" data-layer="strips">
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
            ) : (
              <path d={outline} fill="var(--region)" fillOpacity={0.45} fillRule="evenodd" />
            )}
            {on.outline && (
              <path d={outline} fill="none" stroke="var(--ink)" strokeWidth={1.25} data-layer="outline" />
            )}
            {on.curves && (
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
            {hover !== null && runs && (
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
      <div className="mt-2 flex min-h-6 flex-wrap gap-x-5 gap-y-1 text-sm">
        <LegendItem color="var(--upper)" label={t(alongX ? 'legendUpper' : 'legendRight')} />
        <LegendItem color="var(--lower)" label={t(alongX ? 'legendLower' : 'legendLeft')} />
        <LegendItem color="var(--ink)" label={t('legendLimits')} dashed />
        {hover !== null && runs && (
          <span className="md:ml-auto" data-testid="readout">
            x = {Math.round(hover)}, {t('slice')} = {int(height(runs))} px
          </span>
        )}
      </div>
      <div className="mt-3 grid items-center gap-x-6 sm:grid-cols-[auto_1fr_auto]">
        <label htmlFor="strips" className="text-sm font-semibold">
          {t('strips')}: <span className="inline-block w-8 tabular-nums">{strips.length}</span>
        </label>
        <input
          id="strips"
          type="range"
          min={2}
          max={Math.min(200, a.slices.runs.length)}
          value={n}
          className="h-11 w-full"
          onChange={(e) => {
            setN(Number(e.target.value))
            if (!on.strips) setOn({ ...on, strips: true })
          }}
        />
        <output htmlFor="strips" className="text-sm">
          {t('stripsSum')}: <strong>{int(sum)} px²</strong> (
          {((100 * (sum - a.area_px2)) / a.area_px2).toFixed(2)} %)
        </output>
      </div>
    </section>
  )
}

function LegendItem({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <svg width="22" height="6" aria-hidden>
        <line x1="0" x2="22" y1="3" y2="3" stroke={color} strokeWidth={dashed ? 1.5 : 3} strokeDasharray={dashed ? '5 4' : undefined} />
      </svg>
      {label}
    </span>
  )
}
