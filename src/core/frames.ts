import type { Rect } from './geometry'
import type { Mask, PhotoElement } from './types'

/** Colour of the parts of a frame that are an object rather than a border. */
const BODY = '#15181a'

type Framed = Pick<PhotoElement, 'width' | 'height' | 'mask' | 'border'>

/** The thicker bottom edge of a polaroid. Only a plain border on a rectangle can have one. */
export const canHaveChin = ({ mask, border }: Pick<PhotoElement, 'mask' | 'border'>): boolean =>
  mask === 'rect' && border.style === 'solid' && border.width > 0

const chinOf = (photo: Framed): number =>
  canHaveChin(photo) ? Math.min(photo.border.chin, photo.height / 2) : 0

/** What the frame is made of around its window, or null if the photo fills the whole shape. */
export function bodyColor(photo: Framed): string | null {
  if (photo.mask === 'film' || photo.mask === 'phone') return BODY
  return chinOf(photo) > 0 ? photo.border.color : null
}

/** Height of the strip of holes along each side of a film frame. */
export const filmBand = (width: number, height: number): number => Math.min(width, height) * 0.13

export const phoneBezel = (width: number, height: number): number => Math.min(width, height) * 0.045

/** The cutout at the top of a phone's screen, or at its left when the phone lies on its side. */
export function phoneCamera({ x, y, width, height }: Rect): Rect {
  const [long, thick, gap] = [0.3, 0.06, 0.03].map((part) => part * Math.min(width, height)) as [
    number,
    number,
    number,
  ]
  return width > height
    ? { x: x + gap, y: -long / 2, width: thick, height: long }
    : { x: -long / 2, y: y + gap, width: long, height: thick }
}

/** Where the photo goes, measured from the middle of the element. Crops are worked out against this. */
export function windowOf(photo: Framed): Rect {
  const { width, height, mask } = photo
  const whole = { x: -width / 2, y: -height / 2, width, height }
  if (mask === 'film') {
    const band = filmBand(width, height)
    return { ...whole, y: whole.y + band, height: height - band * 2 }
  }
  if (mask === 'phone') {
    const bezel = phoneBezel(width, height)
    return {
      x: whole.x + bezel,
      y: whole.y + bezel,
      width: width - bezel * 2,
      height: height - bezel * 2,
    }
  }
  return { ...whole, height: height - chinOf(photo) }
}

/** Reshapes the frame so that its window has this ratio (width over height), at much the same size. */
export function withRatio(photo: Framed, ratio: number): { width: number; height: number } {
  const from = windowOf(photo)
  const area = from.width * from.height
  const target = { width: Math.sqrt(area * ratio), height: Math.sqrt(area / ratio) }
  let size = { width: photo.width, height: photo.height }
  // Film and phone edges grow with the frame, so this closes in on the answer.
  for (let i = 0; i < 12; i++) {
    const window = windowOf({ ...photo, ...size })
    size = {
      width: size.width + target.width - window.width,
      height: size.height + target.height - window.height,
    }
  }
  return size
}

/** Shapes whose corners can be rounded. */
export const hasCorners = (mask: Mask): boolean => mask === 'rect' || mask === 'arch'
