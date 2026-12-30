import { t } from '../lib/texts'

const STEPS = ['stepPhoto', 'stepSelect', 'stepIntegral'] as const

/** Where the person is, and the way back. Later steps open by doing the current one. */
export function Steps({ current, onGo }: { current: 0 | 1 | 2; onGo: (step: 0 | 1) => void }) {
  return (
    <nav aria-label={t('steps')}>
      <ol className="mx-auto flex max-w-md items-center font-serif text-base sm:text-lg">
        {STEPS.map((key, i) => {
          const dot = (
            <span
              className={`grid size-7 place-items-center rounded-full border text-sm ${
                i === current
                  ? 'border-region bg-region text-[#15181d]'
                  : i < current
                    ? 'border-ink text-ink'
                    : 'border-line text-muted'
              }`}
            >
              {i + 1}
            </span>
          )
          return (
            <li key={key} className={`flex items-center ${i ? 'grow' : ''}`} aria-current={i === current ? 'step' : undefined}>
              {i > 0 && <span className={`mx-2 h-px grow sm:mx-3 ${i <= current ? 'bg-ink' : 'bg-line'}`} />}
              {i < current ? (
                <button className="flex min-h-11 items-center gap-2 hover:underline" onClick={() => onGo(i as 0 | 1)}>
                  {dot}
                  {t(key)}
                </button>
              ) : (
                <span className={`flex min-h-11 items-center gap-2 ${i === current ? '' : 'text-muted'}`}>
                  {dot}
                  {t(key)}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
