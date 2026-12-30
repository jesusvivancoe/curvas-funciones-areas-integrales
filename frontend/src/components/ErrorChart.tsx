import {
  CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { int } from '../lib/format'
import { t } from '../lib/texts'
import type { Analysis } from '../lib/types'

const axis = {
  stroke: 'var(--line)',
  tick: { fill: 'var(--muted)', fontSize: 14, fontFamily: 'var(--font-serif)' },
}

export function ErrorChart({ a }: { a: Analysis }) {
  const rows = a.strip_series.map((s) => ({
    n: s.n,
    area: s.area,
    e: Math.abs((100 * (s.area - a.area_px2)) / a.area_px2),
  }))
  return (
    <figure className="mt-8">
      <div className="h-60" role="img" aria-label={rows.map((r) => `${r.n}: ${r.e.toFixed(2)} %`).join(', ')}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ left: 0, right: 16, top: 8, bottom: 4 }}>
            <CartesianGrid stroke="var(--grid)" vertical={false} />
            <XAxis dataKey="n" type="category" {...axis} />
            <YAxis width={56} {...axis} tickFormatter={(v: number) => `${+v.toFixed(2)} %`} />
            <Tooltip
              contentStyle={{
                background: 'var(--ground)', border: '1px solid var(--line)', borderRadius: 4,
                fontFamily: 'var(--font-serif)',
              }}
              itemStyle={{ color: 'var(--ink)' }}
              labelFormatter={(n) => `${n} franjas`}
              formatter={(v, _, item) => [
                `${Number(v).toFixed(3)} % (${int((item.payload as { area: number }).area)} px²)`,
                'Error',
              ]}
            />
            <Line dataKey="e" stroke="var(--upper)" strokeWidth={2} isAnimationActive={false}
              dot={{ r: 4, fill: 'var(--upper)', stroke: 'var(--ground)', strokeWidth: 2 }} activeDot={{ r: 6 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="text-center font-serif text-muted">{t('stripsTitle')}</figcaption>
    </figure>
  )
}
