const ART = {
  classic: '....#.... ...###... ...#.#... ..##.##.. ..#...#.. .##...##. .#.....#. ##.....## #########',
  analytic: '#.......# #......## #.....##. #.##..#.. ###.###.. ##...#... #........ #........ #########',
  calculus: '....###.. ...##.##. ...##.... ...##.... ...##.... ...##.... ...##.... .##.##... ..###....',
  computing: '..####... .######.. ########. ##..##### ##..##### ######### .#######. ..#####.. ...##....',
  camera: '......... ...###... ######### ##.....## #..###..# #.#...#.# #.#...#.# #..###..# #########',
  star: '....#.... ....#.... ...###... ######### .#######. ..#####.. ..#####.. .##...##. .#.....#.',
}
export type PixelName = keyof typeof ART

/** Drawn square by square, like the areas this app counts. */
export function PixelIcon({ name, className = 'size-9' }: { name: PixelName; className?: string }) {
  const d = ART[name]
    .split(' ')
    .flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : '')))
    .join('')
  return (
    <svg viewBox="0 0 9 9" className={`shrink-0 ${className}`} shapeRendering="crispEdges" fill="currentColor" aria-hidden>
      <path d={d} />
    </svg>
  )
}
