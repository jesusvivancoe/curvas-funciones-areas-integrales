import { useI18n } from '../lib/i18n'
import type { Warning } from '../lib/types'

export function Warnings({ items }: { items: Warning[] }) {
  const { lang } = useI18n()
  if (!items.length) return null
  return (
    <ul className="space-y-2 text-sm">
      {items.map((w) => (
        <li key={w.code} className="flex gap-2.5" data-warning={w.code}>
          <svg viewBox="0 0 20 20" className="mt-0.5 size-4 shrink-0" aria-hidden>
            <path d="M10 2 19 18H1Z" fill="var(--region)" stroke="var(--ink)" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M10 8v5M10 15v.6" stroke="#0e2747" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
          <span>{w[lang]}</span>
        </li>
      ))}
    </ul>
  )
}
