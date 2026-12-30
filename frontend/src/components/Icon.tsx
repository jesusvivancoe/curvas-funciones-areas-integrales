const PATHS = {
  photo: 'M4 7h3l2-2.5h6L17 7h3v12H4zM12 16.500a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z',
  pick: 'M6 3.5 18.5 12l-6 1.200L9.5 19z',
  add: 'M12 5v14M5 12h14',
  remove: 'M5 12h14',
  rect: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3',
  trace: 'M5 16c-2-5 2-11 7-10s9 5 6 10-10 5-13 0Z',
  ruler: 'M3 15.5 15.5 3 21 8.5 8.5 21zM7 11.500l2 2M10 8.500l2.5 2.500M13 5.500l2 2',
  undo: 'M8 5 4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-3',
  reset: 'M5 12a7 7 0 1 0 2.2-5M5 4v4h4',
  close: 'M6 6l12 12M18 6 6 18',
  down: 'M12 4v11M7 10.500l5 5 5-5M5 20h14',
}
export type IconName = keyof typeof PATHS

export function Icon({ name, className = 'size-5' }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
