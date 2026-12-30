import { useId, useState } from 'react'
import { useI18n } from '../lib/i18n'
import { useWidth } from '../lib/useWidth'

/* A pebble between two curves with an area known in closed form.
   With u = (x - 5) / 4: f = 3 + r(1 + 0.3u) * 2.1 and g = 3 - r(1 - 0.35u) * 1.5, r = sqrt(1 - u^2).
   The odd terms cancel, so A = 4 * (2.1 + 1.5) * pi / 2. */
const root = (u: number) => Math.sqrt(Math.max(0, 1 - u * u))
const upper = (x: number) => 3 + 2.1 * root((x - 5) / 4) * (1 + (0.3 * (x - 5)) / 4)
const lower = (x: number) => 3 - 1.5 * root((x - 5) / 4) * (1 - (0.35 * (x - 5)) / 4)
const EXACT = 4 * 3.6 * (Math.PI / 2)
const A = 1
const B = 9

export function HeroPlane() {
  const { t } = useI18n()
  const [n, setN] = useState(12)
  const [ref, width] = useWidth<HTMLDivElement>(600)
  const id = useId()
  const k = width / 10
  const h = 6 * k
  const X = (x: number) => x * k
  const Y = (y: number) => h - y * k
  const w = (B - A) / n
  const strips = Array.from({ length: n }, (_, i) => {
    const mid = A + (i + 0.5) * w
    return { x: A + i * w, top: upper(mid), bottom: lower(mid) }
  })
  const sum = strips.reduce((s, r) => s + (r.top - r.bottom) * w, 0)
  const path = (f: (x: number) => number) =>
    Array.from({ length: 161 }, (_, i) => {
      const x = 5 - 4 * Math.cos((Math.PI * i) / 160)
      return `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(f(x)).toFixed(1)}`
    }).join('')

  return (
    <div className="min-w-0">
      <div ref={ref} className="panel overflow-hidden">
        <svg width={width} height={h} role="img" aria-label={t('heroAlt')} className="block">
          <g stroke="var(--grid)">
            {Array.from({ length: 9 }, (_, i) => (
              <line key={i} x1={X(i + 1)} x2={X(i + 1)} y1={0} y2={h} />
            ))}
            {Array.from({ length: 5 }, (_, i) => (
              <line key={i} x1={0} x2={width} y1={Y(i + 1)} y2={Y(i + 1)} />
            ))}
          </g>
          {strips.map((r) => (
            <rect
              key={r.x}
              x={X(r.x)}
              y={Y(r.top)}
              width={w * k}
              height={(r.top - r.bottom) * k}
              fill="var(--region)"
              fillOpacity={0.62}
              stroke="var(--surface)"
              strokeWidth={n > 60 ? 0 : 1.5}
            />
          ))}
          <g fill="none" strokeWidth={3} strokeLinecap="round">
            <path d={path(upper)} stroke="var(--upper)" />
            <path d={path(lower)} stroke="var(--lower)" />
          </g>
          <g fill="var(--ink)" fontFamily="var(--font-display)" fontStyle="italic" fontSize={20}>
            <text x={X(6.9)} y={Y(5.4)}>
              f(x)
            </text>
            <text x={X(7.3)} y={Y(1.5)}>
              g(x)
            </text>
          </g>
        </svg>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <label htmlFor={id} className="shrink-0 font-semibold">
          {t('heroStrips')}: <span className="inline-block w-8 tabular-nums">{n}</span>
        </label>
        <input
          id={id}
          type="range"
          min={2}
          max={100}
          value={n}
          onChange={(e) => setN(Number(e.target.value))}
          className="h-11 w-full"
        />
      </div>
      <dl className="grid grid-cols-3 gap-3">
        {(
          [
            ['heroSum', sum],
            ['heroArea', EXACT],
            ['heroGap', sum - EXACT],
          ] as const
        ).map(([key, value]) => (
          <div key={key}>
            <dt className="text-sm text-muted">{t(key)}</dt>
            <dd className="font-display text-xl sm:text-2xl">{value.toFixed(3)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
