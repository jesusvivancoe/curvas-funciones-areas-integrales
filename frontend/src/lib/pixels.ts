import type { Slices } from './types'

/**
 * Cover the region with n columns of equal squares and keep those whose centre is inside.
 * With one column per pixel of the mask this is exactly the pixel count.
 */
export function makePixels(slices: Slices, n: number, y0: number, y1: number) {
  const columns = slices.runs.length
  const count = Math.max(1, Math.min(Math.round(n), columns))
  const size = (columns * slices.dx) / count
  const cells: [number, number][] = []
  for (let i = 0; i < count; i++) {
    const runs = slices.runs[Math.floor(((i + 0.5) * columns) / count)] ?? []
    for (let y = y0; y < y1; y += size) {
      const c = y + size / 2
      if (runs.some(([a, b]) => c >= a && c < b)) cells.push([slices.x0 + i * size, y])
    }
  }
  return { size, cells, area: cells.length * size * size }
}
