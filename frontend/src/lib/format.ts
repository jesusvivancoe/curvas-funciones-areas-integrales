/** Thousands use a thin space, as LaTeX does with "\,". */
export const int = (x: number) => Math.round(x).toLocaleString('en-US').replaceAll(',', '\u202f')
export const texInt = (x: number) => Math.round(x).toLocaleString('en-US').replaceAll(',', '\\,')

/** About three significant digits, without scientific notation for everyday sizes. */
export function sig(x: number): string {
  const a = Math.abs(x)
  if (a >= 1000) return texInt(x)
  if (a >= 100) return x.toFixed(1)
  if (a >= 1 || a === 0) return x.toFixed(2)
  return x.toPrecision(3)
}

export const percent = (x: number) => {
  const r = Math.abs(x) < 0.005 ? 0 : x
  return `${r > 0 ? '+' : ''}${r.toFixed(2)}\u202f%`
}

/** Round step (1, 2 or 5 times a power of ten) for roughly `target` ticks. */
export function ticks(min: number, max: number, target: number): number[] {
  const raw = (max - min) / Math.max(1, target)
  if (!(raw > 0)) return []
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? raw
  const out: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(+v.toFixed(9))
  return out
}
