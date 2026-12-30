/** Mirrors backend/app/api/schemas.py */
export interface Warning {
  code: string
  text: string
}
export type Unit = 'mm' | 'cm' | 'm' | 'in'

export interface ImageInfo {
  width: number
  height: number
  format: string
  working_width: number
  working_height: number
}

export interface Region {
  id: number
  pixels: number
  bbox: number[]
  mask: string
}

export interface Segmentation {
  method: string
  image: ImageInfo
  width: number
  height: number
  mask: string
  regions: Region[]
  warnings: Warning[]
}

export interface Scale {
  x0: number
  y0: number
  x1: number
  y1: number
  length: number
  unit: Unit
}

export type MethodId = 'pixels' | 'strips' | 'simpson' | 'green' | 'curves'

export interface Method {
  id: MethodId
  area: number
  difference_percent: number
  detail: Record<string, number>
}

export interface Curve {
  kind: 'poly' | 'arc' | 'lines'
  degree: number
  segments: number
  latex: string
  rmse: number
  max_error: number
}

export interface Piece {
  a: number
  b: number
  upper: Curve
  lower: Curve
  area: number
  measured_area: number
  samples: { t: number[]; upper: number[]; lower: number[] }
}

export interface Slices {
  x0: number
  dx: number
  runs: [number, number][][]
}

export interface Step {
  title: string
  /** LaTeX between dollar signs. */
  text: string
  latex: string[]
}

export interface Analysis {
  id: string
  image: ImageInfo
  area_px2: number
  mask_pixels: number
  edge_range_px2: [number, number]
  methods: Method[]
  integral: {
    axis: 'x' | 'y'
    kind: 'single' | 'pieces'
    area: number
    pieces: Piece[]
    coverage: number
    mismatch_percent: number
    degree: number | null
  }
  journey: {
    classic: {
      shape: 'rectangle' | 'circle' | 'ellipse' | 'triangle'
      area: number
      latex: string
      overlap_percent: number
      points: [number, number][]
    }
    analytic: { area: number; vertices: number; polygons: [number, number][][] }
  }
  strip_series: { n: number; area: number }[]
  region: { x: [number, number]; y: [number, number]; holes: number; components: number }
  slices: Slices
  contours: [number, number][][]
  physical: null | {
    unit: Unit
    area: number
    integral_area: number
    low: number
    high: number
  }
  latex: {
    general: string
    with_result: string
    pieces: Record<
      'upper' | 'lower' | 'limits' | 'substitution' | 'integral' | 'evaluation',
      string
    >[]
  }
  explanations: { math: Step[]; simple: Step[] }
  warnings: Warning[]
  figure: string | null
}

export interface Example {
  id: string
  title: string
  note: string
  url: string
  width: number
  height: number
  true_area_px2: number
  scale: Scale | null
}
