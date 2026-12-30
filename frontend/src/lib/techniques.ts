import { sig, texInt } from './format'
import type { Analysis } from './types'
import type { PixelName } from '../components/PixelIcon'

export interface Technique {
  icon: PixelName
  name: string
  era: string
  idea: string
  /** The formula as a textbook would introduce it. */
  formula: string
}

export const TECHNIQUES: Technique[] = [
  {
    icon: 'classic',
    name: 'Geometría clásica',
    era: 'Antigüedad',
    idea: 'Una fórmula para cada figura conocida.',
    formula: 'A = b \\cdot h',
  },
  {
    icon: 'analytic',
    name: 'Geometría analítica',
    era: 'Siglo XVII',
    idea: 'Las figuras se vuelven coordenadas y ecuaciones.',
    formula: 'A = \\tfrac12\\bigl|\\textstyle\\sum (x_i y_{i+1} - x_{i+1} y_i)\\bigr|',
  },
  {
    icon: 'calculus',
    name: 'Cálculo integral',
    era: 'Siglos XVII a XIX',
    idea: 'Límites e integrales para bordes curvos.',
    formula: 'A = \\int_a^b \\bigl(f(x) - g(x)\\bigr)\\,dx',
  },
  {
    icon: 'computing',
    name: 'Computación',
    era: 'Siglo XX a hoy',
    idea: 'Casi cualquier región, píxel a píxel.',
    formula: 'A \\approx N \\cdot \\ell^2',
  },
]

const MEANING = {
  rectangle: '$b$ es la base y $h$, la altura.',
  circle: '$r$ es el radio.',
  ellipse: '$a$ y $b$ son los semiejes.',
  triangle: '$b$ es la base y $h$, la altura.',
}

export interface Working {
  /** General formula, what its symbols mean, the person's data in it, and the value. */
  formula: string
  meaning: string
  data: string
  area: number
}

export interface Dials {
  strips: number
  stripSum: number
  limit: boolean
  cells: number
  /** Squares across the region. */
  across: number
  cellArea: number
}

const lines = (...rows: string[]) => `\\begin{gathered}${rows.join(' \\\\[4pt] ')}\\end{gathered}`

/** Everything written beside the picture. Numbers only come from the analysis. */
export function working(a: Analysis, level: number, d: Dials): Working {
  const { classic, analytic } = a.journey
  const width = a.slices.runs.length * a.slices.dx
  if (level === 0) {
    // The server writes "A = general = with numbers".
    const [, general = '', numbers = ''] = classic.latex.split(' = ')
    return {
      formula: `A = ${general}`,
      meaning: MEANING[classic.shape],
      data: `A = ${numbers}`,
      area: classic.area,
    }
  }
  if (level === 1) {
    const [x, y] = analytic.polygons[0]?.[0] ?? [0, 0]
    return {
      formula: 'A = \\frac12\\left|\\sum_{i=1}^{n} (x_i\\,y_{i+1} - x_{i+1}\\,y_i)\\right|',
      meaning: `$(x_i, y_i)$ son las coordenadas de cada vértice.${a.region.holes ? ' El área de los huecos se resta.' : ''}`,
      data: lines(
        `n = ${analytic.vertices},\\quad (x_1, y_1) = (${x.toFixed(1)},\\ ${y.toFixed(1)}),\\ \\dots`,
        `A = \\tfrac12 \\cdot ${texInt(2 * analytic.area)}`,
      ),
      area: analytic.area,
    }
  }
  if (level === 2) {
    if (d.limit) {
      const one = a.integral.pieces.length === 1 ? a.integral.pieces[0] : undefined
      const [f, g, t] = a.integral.axis === 'x' ? ['f', 'g', 'x'] : ['r', 'l', 'y']
      return {
        formula: a.latex.general,
        meaning: one
          ? `$${f}$ y $${g}$ son las curvas ajustadas al borde.`
          : `Cada una de las ${a.integral.pieces.length} piezas tiene su par de curvas.`,
        data: one
          ? `A \\approx \\int_{${one.a.toFixed(0)}}^{${one.b.toFixed(0)}} \\bigl(${f}(${t}) - ${g}(${t})\\bigr)\\,d${t}`
          : `A \\approx ${a.integral.pieces
              .map((p) => texInt(p.area))
              .slice(0, 4)
              .join(' + ')}${a.integral.pieces.length > 4 ? ' + \\cdots' : ''}`,
        area: a.integral.area,
      }
    }
    const dx = width / d.strips
    return {
      formula: 'A = \\lim_{n\\to\\infty} \\sum_{i=1}^{n} h(x_i)\\,\\Delta x = \\int_a^b h(x)\\,dx',
      meaning: '$h(x_i)$ es la altura de cada franja y $\\Delta x$, su ancho.',
      data: lines(
        `\\Delta x = \\tfrac{${width.toFixed(0)}}{${d.strips}} \\approx ${dx.toFixed(2)},\\quad \\textstyle\\sum h(x_i) \\approx ${texInt(d.stripSum / dx)}`,
        `A \\approx ${texInt(d.stripSum / dx)} \\cdot \\tfrac{${width.toFixed(0)}}{${d.strips}}`,
      ),
      area: d.stripSum,
    }
  }
  return {
    formula: 'A \\approx N \\cdot \\ell^2',
    meaning: '$N$ es el número de cuadros y $\\ell$, el lado de cada uno.',
    data: `A \\approx ${texInt(d.cells)} \\cdot \\left(\\tfrac{${width.toFixed(0)}}{${d.across}}\\right)^2`,
    area: d.cellArea,
  }
}

export const precision = (area: number, reference: number) =>
  Math.max(0, 100 - (100 * Math.abs(area - reference)) / reference)

/** Areas in the unit the person chose, or in square pixels. */
export function measureText(a: Analysis) {
  const p = a.physical
  const factor = p ? p.area / a.area_px2 : 1
  const unit = `\\ \\text{${p ? p.unit : 'px'}}^2`
  return (px: number) => `${p ? sig(px * factor) : texInt(px)}${unit}`
}
