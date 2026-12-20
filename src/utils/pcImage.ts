import { decodePixels, PAINT_COLORS, PAINT_HEIGHT, PAINT_WIDTH } from '~/utils/pcFiles'

const rgb = PAINT_COLORS.map(hex => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16)))

/** Draws the colour indexes of a drawing on a 96×64 canvas. */
export function drawPixels(ctx: CanvasRenderingContext2D, indexes: ArrayLike<number>) {
  const image = ctx.createImageData(PAINT_WIDTH, PAINT_HEIGHT)
  for (let i = 0; i < indexes.length; i++) {
    const [r, g, b] = rgb[indexes[i]] ?? rgb[1]
    image.data[i * 4] = r
    image.data[i * 4 + 1] = g
    image.data[i * 4 + 2] = b
    image.data[i * 4 + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
}

const cache = new Map<string, string>()

/** PNG data url of a stored drawing, or '' where there is no canvas (build). */
export function pixelsToDataUrl(code: string): string {
  if (typeof document === 'undefined')
    return ''
  const hit = cache.get(code)
  if (hit)
    return hit
  const canvas = document.createElement('canvas')
  canvas.width = PAINT_WIDTH
  canvas.height = PAINT_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx)
    return ''
  drawPixels(ctx, decodePixels(code))
  const url = canvas.toDataURL('image/png')
  if (cache.size > 60)
    cache.delete(cache.keys().next().value as string)
  cache.set(code, url)
  return url
}
