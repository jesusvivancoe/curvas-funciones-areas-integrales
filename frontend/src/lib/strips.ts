import type { Slices } from './types'

export interface Strip {
  x: number
  width: number
  /** Vertical intervals of the region at the middle of the strip, y up. */
  runs: [number, number][]
}

/** Midpoint strips. Same rule as strip_sum() in backend/app/mathematics/area.py. */
export function makeStrips(slices: Slices, count: number): Strip[] {
  const columns = slices.runs.length
  const n = Math.max(1, Math.min(Math.round(count), columns))
  const width = (columns * slices.dx) / n
  return Array.from({ length: n }, (_, i) => ({
    x: slices.x0 + i * width,
    width,
    runs: slices.runs[Math.floor(((i + 0.5) * columns) / n)] ?? [],
  }))
}

export const height = (runs: [number, number][]) => runs.reduce((s, [a, b]) => s + b - a, 0)

export const stripArea = (strips: Strip[]) =>
  strips.reduce((s, r) => s + r.width * height(r.runs), 0)
