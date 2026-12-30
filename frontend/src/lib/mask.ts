/** Selection layers. A mask is a canvas whose alpha channel is the selection. */

export function blankMask(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c
}

export function context(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas is not available')
  return ctx
}

export function copyMask(mask: HTMLCanvasElement): HTMLCanvasElement {
  const c = blankMask(mask.width, mask.height)
  context(c).drawImage(mask, 0, 0)
  return c
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('The image could not be shown'))
    img.src = src
  })
}

/** Server masks are black and white. Turn white into opaque and black into nothing. */
export async function maskFromPng(url: string): Promise<HTMLCanvasElement> {
  const img = await loadImage(url)
  const c = blankMask(img.naturalWidth, img.naturalHeight)
  const ctx = context(c)
  ctx.drawImage(img, 0, 0)
  const data = ctx.getImageData(0, 0, c.width, c.height)
  for (let i = 0; i < data.data.length; i += 4) {
    data.data[i + 3] = data.data[i] ?? 0
    data.data[i] = data.data[i + 1] = data.data[i + 2] = 255
  }
  ctx.putImageData(data, 0, 0)
  return c
}

/**
 * Synchronous on purpose. Chrome runs `toBlob` when the page is idle, which on a
 * busy device can delay the request for seconds without any visible reaction.
 */
export function maskToPng(mask: HTMLCanvasElement): Blob {
  const c = blankMask(mask.width, mask.height)
  const ctx = context(c)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(mask, 0, 0)
  const bytes = atob(c.toDataURL('image/png').split(',')[1] ?? '')
  return new Blob([Uint8Array.from(bytes, (b) => b.charCodeAt(0))], { type: 'image/png' })
}

export function isEmpty(mask: HTMLCanvasElement): boolean {
  const { data } = context(mask).getImageData(0, 0, mask.width, mask.height)
  for (let i = 3; i < data.length; i += 4) if ((data[i] ?? 0) > 127) return false
  return true
}

export function contains(mask: HTMLCanvasElement, x: number, y: number): boolean {
  return (context(mask).getImageData(Math.floor(x), Math.floor(y), 1, 1).data[3] ?? 0) > 127
}
