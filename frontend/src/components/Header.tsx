import { useI18n } from '../lib/i18n'
import { useTheme } from '../lib/theme'

export function Header({ onHome }: { onHome: () => void }) {
  const { t, lang, setLang } = useI18n()
  const [dark, toggle] = useTheme()
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <button
          onClick={onHome}
          aria-label={`IntegralVision. ${t('home')}`}
          className="flex min-h-11 items-center gap-2.5 font-display text-xl"
        >
          <img src="/favicon.svg" alt="" className="size-7" />
          IntegralVision
        </button>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="lang">
            {t('language')}
          </label>
          <select
            id="lang"
            className="field text-sm"
            value={lang}
            onChange={(e) => setLang(e.target.value === 'es' ? 'es' : 'en')}
          >
            <option value="en">English</option>
            <option value="es">Español</option>
          </select>
          <button
            className="btn-quiet w-11 px-0"
            onClick={toggle}
            aria-label={dark ? t('toLight') : t('toDark')}
            title={dark ? t('toLight') : t('toDark')}
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              {dark ? (
                <>
                  <circle cx="12" cy="12" r="4.5" />
                  <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.400M17.6 17.6 19 19M19 5l-1.4 1.400M6.4 17.6 5 19" />
                </>
              ) : (
                <path d="M20 14.500A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.500Z" strokeLinejoin="round" />
              )}
            </svg>
          </button>
        </div>
      </div>
    </header>
  )
}
