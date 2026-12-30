import { int, percent } from '../lib/format'
import { useI18n } from '../lib/i18n'
import type { Analysis } from '../lib/types'

/** Differences are often under 0.01 %, so numbers with a small bar read better than a chart. */
export function MethodTable({ a }: { a: Analysis }) {
  const { t } = useI18n()
  const top = Math.max(0.05, ...a.methods.map((m) => Math.abs(m.difference_percent)))
  return (
    <section aria-labelledby="compare" className="min-w-0">
      <h2 id="compare" className="text-2xl">
        {t('compareTitle')}
      </h2>
      <p className="mt-1 max-w-[60ch] text-sm text-muted">{t('compareText')}</p>
      <table className="mt-2 w-full text-sm">
        <thead>
          <tr className="border-b border-line text-muted">
            <th className="py-2 text-left font-normal">{t('method')}</th>
            <th className="py-2 text-right font-normal">{t('areaPx')}</th>
            <th className="w-2/5 py-2 text-right font-normal">{t('error')}</th>
          </tr>
        </thead>
        <tbody>
          {a.methods.map((m) => (
            <tr key={m.id} className="border-b border-line">
              <td className="py-2">{t(`m_${m.id}`)}</td>
              <td className="py-2 text-right" data-method={m.id}>
                {int(m.area)}
              </td>
              <td className="py-2 pl-6">
                <span className="flex items-center justify-end gap-3">
                  <span
                    className="h-2.5 rounded-r-sm bg-upper"
                    style={{ width: `${(55 * Math.abs(m.difference_percent)) / top}%` }}
                    aria-hidden
                  />
                  <span className="w-16 text-right">
                    {m.id === 'pixels' ? '' : percent(m.difference_percent)}
                  </span>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
