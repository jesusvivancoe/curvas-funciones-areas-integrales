import type { Analysis, Example, Scale, Segmentation } from './types'

export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
export const MAX_UPLOAD_MB = 10
const TYPES = ['image/png', 'image/jpeg', 'image/webp']
/** Free hosting can need about a minute to wake up. */
const TIMEOUT_MS = 120_000

export class ApiError extends Error {
  constructor(
    public code: string,
    message = code,
  ) {
    super(message)
  }
}

/** Quick checks before spending the upload. The server checks again by content. */
export function checkFile(file: File): void {
  if (!TYPES.includes(file.type)) throw new ApiError('unsupported_format')
  if (file.size === 0) throw new ApiError('empty_file')
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) throw new ApiError('file_too_large')
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  let response: Response
  try {
    response = await fetch(API_URL + path, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch (e) {
    const timedOut = e instanceof DOMException && e.name === 'TimeoutError'
    throw new ApiError(timedOut ? 'timeout' : 'network')
  }
  if (response.ok) return response
  const body = (await response.json().catch(() => null)) as {
    error?: { code: string; message: string }
  } | null
  // A proxy or host page answers without our JSON when the API itself is down.
  if (!body?.error) throw new ApiError(response.status >= 502 ? 'network' : 'internal')
  throw new ApiError(body.error.code, body.error.message)
}

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await request(path, init)
  try {
    return (await response.json()) as T
  } catch {
    throw new ApiError('network')
  }
}

export const getExamples = () => json<Example[]>('/api/examples')

export async function getExampleFile(example: Example): Promise<File> {
  const blob = await (await request(example.url)).blob()
  return new File([blob], `${example.id}.jpg`, { type: 'image/jpeg' })
}

export function segment(image: File, rect?: number[]): Promise<Segmentation> {
  const form = new FormData()
  form.set('image', image)
  if (rect) form.set('rect', JSON.stringify(rect))
  return json('/api/segment', { method: 'POST', body: form })
}

export interface AnalyzeOptions {
  mask: Blob
  scale: Scale | null
  degree: number | null
  figure?: boolean
}

export function analyze(image: File, o: AnalyzeOptions): Promise<Analysis> {
  const form = new FormData()
  form.set('image', image)
  form.set('mask', o.mask, 'mask.png')
  if (o.scale) form.set('scale', JSON.stringify(o.scale))
  if (o.degree !== null) form.set('degree', String(o.degree))
  if (o.figure) form.set('figure', 'true')
  return json('/api/analyze', { method: 'POST', body: form })
}
