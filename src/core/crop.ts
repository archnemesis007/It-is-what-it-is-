import { clamp, type Point, type Rect } from './geometry'
import type { Crop } from './types'

export const MAX_CROP_ZOOM = 6

interface Size {
  width: number
  height: number
}

/** Logical px per photo px at the given crop zoom. Zoom 1 is object-fit: cover. */
const cropScale = (photo: Size, frame: Size, zoom: number): number =>
  Math.max(frame.width / photo.width, frame.height / photo.height) * zoom

/** Keeps the photo covering its frame: no gap can ever appear at an edge. */
export function clampCrop(crop: Crop, photo: Size, frame: Size): Crop {
  const zoom = clamp(crop.zoom, 1, MAX_CROP_ZOOM)
  const scale = cropScale(photo, frame, zoom)
  // Half of the visible area, as a fraction of the photo. At most 0.5 because zoom >= 1.
  const halfX = Math.min(frame.width / scale / photo.width / 2, 0.5)
  const halfY = Math.min(frame.height / scale / photo.height / 2, 0.5)
  return {
    zoom,
    focusX: clamp(crop.focusX, halfX, 1 - halfX),
    focusY: clamp(crop.focusY, halfY, 1 - halfY),
  }
}

/** The part of the photo to draw, in photo pixels. */
export function cropSource(crop: Crop, photo: Size, frame: Size): Rect {
  const { zoom, focusX, focusY } = clampCrop(crop, photo, frame)
  const scale = cropScale(photo, frame, zoom)
  const width = frame.width / scale
  const height = frame.height / scale
  return {
    x: focusX * photo.width - width / 2,
    y: focusY * photo.height - height / 2,
    width,
    height,
  }
}

/** Where the whole uncropped photo sits, relative to the frame centre. Used by crop mode. */
export function photoPlacement(crop: Crop, photo: Size, frame: Size): Rect {
  const { zoom, focusX, focusY } = clampCrop(crop, photo, frame)
  const scale = cropScale(photo, frame, zoom)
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
export function panCrop(crop: Crop, delta: Point, photo: Size, frame: Size & Flips): Crop {
  const { width, height } = photoPlacement(crop, photo, frame)
  return clampCrop(
    {
      ...crop,
      focusX: crop.focusX - (frame.flipX ? -delta.x : delta.x) / width,
      focusY: crop.focusY - (frame.flipY ? -delta.y : delta.y) / height,
    },
    photo,
    frame,
  )
}
