/** A decoded photo. `width` and `height` are the original's, whichever version `image` holds. */
export interface Photo {
  image: ImageBitmap | HTMLCanvasElement
  width: number
  height: number
}

export type PhotoMap = ReadonlyMap<string, Photo>

/** iOS keeps canvas memory until the canvas is resized, not until it is garbage collected. */
export function releaseCanvas(canvas: Photo['image']) {
  if (canvas instanceof HTMLCanvasElement) canvas.width = canvas.height = 0
}
