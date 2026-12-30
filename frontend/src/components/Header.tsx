import { APP, t } from '../lib/texts'
import { useTheme } from '../lib/theme'

export function Header({ onHome }: { onHome: () => void }) {
  const [dark, toggle] = useTheme()
  const label = t(dark ? 'toLight' : 'toDark')
  return (
    <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-3">
      <button
        onClick={onHome}
        aria-label={`${APP}. ${t('home')}`}
        className="flex min-h-11 items-center gap-2 text-left font-serif text-base leading-tight sm:text-xl"
      >
        <span className="text-2xl text-upper italic" aria-hidden>
          ∫
        </span>
        {APP}
      </button>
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
    </header>
  )
}
