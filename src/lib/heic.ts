import { readFile } from 'node:fs/promises'
import decodeHeic from 'heic-decode'

/** The picture in a HEIC or HEIF file, which the image library can't read on its own: read through its own decoder, upright. */

export interface Pixels {
  /** RGBA, four bytes a pixel. */
  data: Uint8ClampedArray
  width: number
  height: number
}

/** The most pixels a HEIC photo may have to be decoded: past the largest phone cameras, short of filling memory. */
const MAX_HEIC_PIXELS = 200_000_000

/** A HEIC photo's pixels, measured before anything is decoded, so a giant one is refused for free. */
export async function heicPixels(path: string): Promise<Pixels> {
  const images = await decodeHeic.all({ buffer: await readFile(path) })
  try {
    const first = images[0]
    if (!first || first.width * first.height > MAX_HEIC_PIXELS) throw new Error('The HEIC picture is too large to decode')
    const { data, width, height } = await first.decode()
    return { data, width, height }
  } finally {
    images.dispose()
  }
}
