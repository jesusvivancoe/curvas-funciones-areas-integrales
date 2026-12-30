import {
  CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { int } from '../lib/format'
import { useI18n } from '../lib/i18n'
import type { Analysis } from '../lib/types'

const axis = { stroke: 'var(--line)', tick: { fill: 'var(--muted)', fontSize: 12 } }
const tooltip = {
  contentStyle: {
    background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 4,
    color: 'var(--ink)', fontSize: 14,
  },
  itemStyle: { color: 'var(--ink)' },
}

export function ConvergenceChart({ a }: { a: Analysis }) {
  const { t } = useI18n()
  const rows = a.strip_series.map((s) => ({
    n: s.n,
    area: s.area,
    e: Math.abs((100 * (s.area - a.area_px2)) / a.area_px2),
  }))
  return (
    <section aria-labelledby="converge" className="min-w-0">
      <h2 id="converge" className="text-2xl">
        {t('convergeTitle')}
      </h2>
      <p className="mt-1 max-w-[60ch] text-sm text-muted">{t('convergeText')}</p>
      <div className="mt-3 h-72" role="img" aria-label={rows.map((r) => `${r.n}: ${r.e.toFixed(2)} %`).join(', ')}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ left: 0, right: 16, top: 8, bottom: 18 }}>
            <CartesianGrid stroke="var(--grid)" vertical={false} />
            <XAxis dataKey="n" type="category" {...axis} label={{ value: t('convergeAxis'), position: 'insideBottom', offset: -10, fill: 'var(--muted)', fontSize: 12 }} />
            <YAxis width={52} {...axis} tickFormatter={(v: number) => `${+v.toFixed(2)} %`} />
            <Tooltip
              {...tooltip}
              labelFormatter={(n) => `${n} ${t('convergeAxis')}`}
              formatter={(v, _, item) => [
                `${Number(v).toFixed(3)} % (${int((item.payload as { area: number }).area)} px²)`,
                t('error'),
              ]}
            />
            <Line dataKey="e" stroke="var(--upper)" strokeWidth={2} isAnimationActive={false}
              dot={{ r: 4, fill: 'var(--upper)', stroke: 'var(--surface)', strokeWidth: 2 }} activeDot={{ r: 6 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}
