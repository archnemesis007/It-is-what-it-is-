import { clamp, type Point, type Rect } from './geometry'
import type { Crop } from './types'

export const MAX_CROP_ZOOM = 6
export const MAX_STRAIGHTEN = 45

/** The middle of the photo, filling the frame. */
export const DEFAULT_CROP: Crop = { zoom: 1, focusX: 0.5, focusY: 0.5, angle: 0, fit: false }

interface Size {
  width: number
  height: number
}

/** The upright box around something this size after it has been turned. */
function boxAround({ width, height }: Size, degrees: number): Size {
  const angle = (degrees * Math.PI) / 180
  const cos = Math.abs(Math.cos(angle))
  const sin = Math.abs(Math.sin(angle))
  return { width: width * cos + height * sin, height: width * sin + height * cos }
}

/**
 * How the crop works out for one photo in one frame.
 *
 * Turning the photo inside the frame is the same as turning the frame over the photo. So a photo covers
 * a frame when it covers the box around the turned frame, and everything here is measured against that.
 */
function solve(crop: Crop, photo: Size, frame: Size) {
  const zoom = clamp(crop.zoom, 1, MAX_CROP_ZOOM)
  const reach = boxAround(frame, crop.angle)
  const turned = boxAround(photo, crop.angle)
  // Logical px per photo px. Fill just covers the frame, and fit just shows all of the photo.
  const snug = crop.fit
    ? Math.min(frame.width / turned.width, frame.height / turned.height)
    : Math.max(reach.width / photo.width, reach.height / photo.height)
  const scale = snug * zoom
  /** Half of what shows, as a fraction of the photo. At 0.5 or more there is no room to move. */
  const focus = (value: number, shown: number, whole: number) => {
    const half = Math.min(shown / scale / whole / 2, 0.5)
    return clamp(value, half, 1 - half)
  }
  return {
    zoom,
    scale,
    reach,
    focusX: focus(crop.focusX, reach.width, photo.width),
    focusY: focus(crop.focusY, reach.height, photo.height),
  }
}

/** Keeps the photo covering its frame, whatever its angle: no gap can ever appear at an edge. */
export function clampCrop(crop: Crop, photo: Size, frame: Size): Crop {
  const { zoom, focusX, focusY } = solve(crop, photo, frame)
  return { ...crop, zoom, focusX, focusY }
}

/**
 * What to draw: `source` in photo pixels, and `place` around the middle of the frame. Turn the canvas by
 * the crop's angle first. A turned photo reaches past the frame, so it has to be clipped.
 */
export function cropWindow(crop: Crop, photo: Size, frame: Size): { source: Rect; place: Rect } {
  const { scale, reach, focusX, focusY } = solve(crop, photo, frame)
  const middle = { x: focusX * photo.width, y: focusY * photo.height }
  const left = Math.max(middle.x - reach.width / scale / 2, 0)
  const top = Math.max(middle.y - reach.height / scale / 2, 0)
  const source = {
    x: left,
    y: top,
    width: Math.min(middle.x + reach.width / scale / 2, photo.width) - left,
    height: Math.min(middle.y + reach.height / scale / 2, photo.height) - top,
  }
  return {
    source,
    place: {
      x: (source.x - middle.x) * scale,
      y: (source.y - middle.y) * scale,
      width: source.width * scale,
      height: source.height * scale,
    },
  }
}

/** The frame as the photo sees it: its middle and size as fractions of the photo. */
export function frameOnPhoto(crop: Crop, photo: Size, frame: Size): Rect {
  const { scale, focusX, focusY } = solve(crop, photo, frame)
  return {
    x: focusX,
    y: focusY,
    width: frame.width / scale / photo.width,
    height: frame.height / scale / photo.height,
  }
}

/** Where the whole uncropped photo sits, relative to the frame centre. Used by crop mode. */
export function photoPlacement(crop: Crop, photo: Size, frame: Size): Rect {
  const { scale, focusX, focusY } = solve(crop, photo, frame)
  const width = photo.width * scale
  const height = photo.height * scale
  return { x: -focusX * width, y: -focusY * height, width, height }
}

/** Mirrored photos move the other way for the same change of focus. */
interface Flips {
  flipX?: boolean
  flipY?: boolean
}

/** Pans the photo inside its frame by a distance in the frame's own (unrotated) axes. */
export function panCrop(
  crop: Crop,
  delta: Point,
  photo: Size,
  frame: Size,
  { flipX, flipY }: Flips = {},
): Crop {
  const { width, height } = photoPlacement(crop, photo, frame)
  const angle = (-crop.angle * Math.PI) / 180
  const along = {
    x: delta.x * Math.cos(angle) - delta.y * Math.sin(angle),
    y: delta.x * Math.sin(angle) + delta.y * Math.cos(angle),
  }
  return clampCrop(
    {
      ...crop,
      focusX: crop.focusX - (flipX ? -along.x : along.x) / width,
      focusY: crop.focusY - (flipY ? -along.y : along.y) / height,
    },
    photo,
    frame,
  )
}
