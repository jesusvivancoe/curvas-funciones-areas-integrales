import type { ReactNode } from 'react'
import { rank } from '../lib/game'
import { APP, t } from '../lib/texts'
import { useTheme } from '../lib/theme'
import { PixelIcon } from './PixelIcon'

export function Header({ onHome, points, children }: { onHome: () => void; points: number; children: ReactNode }) {
  const [dark, toggle] = useTheme()
  const label = t(dark ? 'toLight' : 'toDark')
  return (
    <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 px-5 py-2 lg:flex-nowrap">
      <button
        onClick={onHome}
        aria-label={`${APP}. ${t('home')}`}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left font-pixel text-lg leading-none sm:text-2xl lg:flex-none"
      >
        <PixelIcon name="calculus" className="size-7 text-region" />
        {APP}
      </button>
      <div className="order-last w-full lg:order-none lg:w-96">{children}</div>
      <div className="flex shrink-0 items-center gap-1">
        <p className="flex items-center gap-1.5 font-pixel leading-none" title={rank(points)} data-testid="points">
          <PixelIcon name="star" className="size-5 text-region" />
          <span className="sr-only">{t('points')}: </span>
          <span className="text-3xl">{points}</span>
          <span className="hidden text-xl text-muted xl:inline">{rank(points)}</span>
        </p>
      <button className="grid size-11 place-items-center rounded-full text-muted hover:text-ink" onClick={toggle} aria-label={label} title={label}>
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          {dark ? (
            <>
              <circle cx="12" cy="12" r="4.5" />
              <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19" />
            </>
          ) : (
            <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" strokeLinejoin="round" />
          )}
        </svg>
      </button>
      </div>
    </header>
  )
}
