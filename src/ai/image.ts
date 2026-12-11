export type ImageInput = {
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif'
  data: string
}

export function fitWithin(
  width: number,
  height: number,
  maxEdge = 1568,
): { width: number; height: number } {
  const longest = Math.max(width, height)
  if (longest <= maxEdge) {
    return { width, height }
  }
  const scale = maxEdge / longest
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  }
}

export async function prepareImage(file: Blob): Promise<ImageInput> {
  const bitmap = await createImageBitmap(file)
  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable')
    }
    ctx.drawImage(bitmap, 0, 0, width, height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
    const commaIdx = dataUrl.indexOf(',')
    const data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl
    return { mediaType: 'image/jpeg', data }
  } finally {
    bitmap.close()
  }
}
