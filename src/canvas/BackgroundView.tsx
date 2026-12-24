import { Image, Rect, Shape } from 'react-konva'
import { NO_ADJUSTMENTS } from '@/core/adjustments'
import { backdropsOf, backgroundCrop, photoBoxes } from '@/core/backgrounds'
import { cropWindow } from '@/core/crop'
import type { Rect as Box } from '@/core/geometry'
import { stopsOf } from '@/core/gradients'
import type { Background, Doc, PhotoBackground } from '@/core/types'
import type { PhotoMap } from './photo'
import { paintTexture } from './textures'
import { useAdjusted } from './useAdjusted'

/** Shown until the photo has loaded. */
const NO_PHOTO = '#c9cdcf'

function fillOf(background: Background, { width, height }: { width: number; height: number }) {
  if (background.type === 'solid') return { fill: background.color }
  if (background.type === 'photo') return { fill: NO_PHOTO }
  const colors = stopsOf(background).flatMap(({ color, at }) => [at / 100, color])
  if (background.radial) {
    const middle = { x: width / 2, y: height / 2 }
    return {
      fillRadialGradientStartPoint: middle,
      fillRadialGradientEndPoint: middle,
      fillRadialGradientStartRadius: 0,
      fillRadialGradientEndRadius: Math.hypot(width, height) / 2,
      fillRadialGradientColorStops: colors,
    }
  }
  const angle = (background.angle * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  // Long enough that the first and last stops land exactly on the corners.
  const reach = (Math.abs(width * cos) + Math.abs(height * sin)) / 2
  return {
    fillLinearGradientStartPoint: { x: width / 2 - cos * reach, y: height / 2 - sin * reach },
    fillLinearGradientEndPoint: { x: width / 2 + cos * reach, y: height / 2 + sin * reach },
    fillLinearGradientColorStops: colors,
  }
}

function PhotoFill({
  background,
  boxes,
  photos,
}: {
  background: PhotoBackground
  boxes: Box[]
  photos: PhotoMap
}) {
  const photo = photos.get(background.assetId)
  // Three times as far along as a photo's own blur goes, as nothing here has to stay recognisable.
  const image = useAdjusted(photo?.image, { ...NO_ADJUSTMENTS, blur: background.blur * 3 })
  if (!photo || !image) return null
  const ratio = image.width / photo.width
  return boxes.map((box) => {
    const { source, place } = cropWindow(backgroundCrop(background), photo, box)
    return (
      <Image
        key={`${box.x} ${box.y}`}
        image={image}
        x={box.x + box.width / 2 + place.x}
        y={box.y + box.height / 2 + place.y}
        width={place.width}
        height={place.height}
        crop={{
          x: source.x * ratio,
          y: source.y * ratio,
          width: source.width * ratio,
          height: source.height * ratio,
        }}
        listening={false}
      />
    )
  })
}

/**
 * The document background, then any per-slide overrides. Draw it in the same Konva Layer as the
 * elements: each Layer is its own canvas, and blend modes cannot reach through to another one.
 */
export function BackgroundView({ doc, photos }: { doc: Doc; photos: PhotoMap }) {
  return backdropsOf(doc).flatMap(({ key, box, background }) => {
    const { texture } = background
    return [
      // Remount when the fill type changes, so no solid or gradient attributes linger on the node.
      <Rect
        key={`${key}-${background.type}-${background.type === 'gradient' && background.radial}`}
        {...box}
        {...fillOf(background, box)}
        listening={false}
      />,
      background.type === 'photo' && (
        <PhotoFill
          key={`${key}-image`}
          background={background}
          boxes={photoBoxes(doc, box, background)}
          photos={photos}
        />
      ),
      background.type === 'photo' && background.dim > 0 && (
        <Rect
          key={`${key}-dim`}
          {...box}
          fill="#000000"
          opacity={background.dim / 100}
          listening={false}
        />
      ),
      texture && (
        <Shape
          key={`${key}-texture`}
          listening={false}
          sceneFunc={({ _context: context }) =>
            paintTexture(context, texture.name, box, texture.strength / 100)
          }
        />
      ),
    ]
  })
}
