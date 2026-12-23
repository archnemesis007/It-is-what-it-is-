/** A decoded photo. `width` and `height` are the original's, whichever version `image` holds. */
export interface Photo {
  image: ImageBitmap | HTMLCanvasElement
  width: number
  height: number
}

export type PhotoMap = ReadonlyMap<string, Photo>
