import type Konva from 'konva'
import { memo } from 'react'
import { Ellipse, Group, Image, Rect, Shape, Text, type KonvaNodeEvents } from 'react-konva'
import { cropSource } from '@/core/crop'
import { settingsOf } from '@/core/looks'
import type { BlendMode, Element, Mask, PhotoElement, TextElement } from '@/core/types'
import type { Photo } from './photo'
import { backgroundBlocks, textAttributes } from './text'
import { useAdjusted } from './useAdjusted'

/**
 * Draws one element. The editor, preview, thumbnails and export all use this same component, which
 * is what guarantees that the export looks like the editor. Do not add a second renderer.
 */

/** hidden: exports. tone: a flat colour, for thumbnails. button: adds a plus, for the editor. */
export type EmptyFrames = 'hidden' | 'tone' | 'button'

const compositeOf = (blend: BlendMode): GlobalCompositeOperation =>
  blend === 'normal' ? 'source-over' : blend

const shadowAttributes = ({ shadow }: Element) =>
  shadow && {
    shadowColor: shadow.color,
    shadowOpacity: shadow.opacity,
    shadowBlur: shadow.blur,
    shadowOffsetX: shadow.x,
    shadowOffsetY: shadow.y,
  }

/** Traces a frame outline centred on the origin. */
export function traceMask(
  context: Konva.Context | CanvasRenderingContext2D,
  mask: Mask,
  width: number,
  height: number,
  cornerRadius: number,
) {
  const w = Math.max(width, 0)
  const h = Math.max(height, 0)
  context.beginPath()
  if (mask === 'ellipse') {
    context.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2)
  } else {
    const limit = Math.min(w, h) / 2
    const bottom = Math.min(Math.max(cornerRadius, 0), limit)
    const top = mask === 'arch' ? limit : bottom
    context.roundRect(-w / 2, -h / 2, w, h, [top, top, bottom, bottom])
  }
  context.closePath()
}

function PhotoBody({
  element,
  photo,
  emptyFrames,
}: {
  element: PhotoElement
  photo: Photo | undefined
  emptyFrames: EmptyFrames
}) {
  const { width, height, mask, cornerRadius, border } = element
  // Crop is stored against the original's size; the image in hand may be a smaller proxy.
  const source = photo && cropSource(element.crop, photo, element)
  const ratio = photo ? photo.image.width / photo.width : 1
  const image = useAdjusted(
    photo?.image,
    settingsOf(element),
    photo &&
      source && {
        x: source.x / photo.width,
        y: source.y / photo.height,
        width: source.width / photo.width,
        height: source.height / photo.height,
      },
  )
  if (!photo && emptyFrames === 'hidden') return null
  const composite = compositeOf(element.blend)
  const box = { x: -width / 2, y: -height / 2, width, height }

  return (
    <>
      {(element.shadow || !photo) && (
        <Shape
          {...shadowAttributes(element)}
          fill={photo ? border.color : element.placeholder}
          globalCompositeOperation={composite}
          sceneFunc={(context, shape) => {
            traceMask(context, mask, width, height, cornerRadius)
            context.fillShape(shape)
          }}
        />
      )}
      {image && source && (
        <Group
          clipFunc={(context) => {
            // By default browsers skip pixels when they shrink a photo, which makes grain and fine
            // detail look harsher on a small screen than in the exported file.
            context.setAttr('imageSmoothingQuality', 'high')
            traceMask(context, mask, width, height, cornerRadius)
          }}
        >
          <Image
            // Scaling about the centre mirrors the photo without moving it.
            {...box}
            x={element.flipX ? width / 2 : box.x}
            y={element.flipY ? height / 2 : box.y}
            scaleX={element.flipX ? -1 : 1}
            scaleY={element.flipY ? -1 : 1}
            image={image}
            crop={{
              x: source.x * ratio,
              y: source.y * ratio,
              width: source.width * ratio,
              height: source.height * ratio,
            }}
            globalCompositeOperation={composite}
          />
        </Group>
      )}
      {border.width > 0 && (
        <Shape
          stroke={border.color}
          strokeWidth={border.width}
          globalCompositeOperation={composite}
          listening={false}
          sceneFunc={(context, shape) => {
            // Inset by half the stroke so the border stays inside the frame.
            const inset = border.width
            traceMask(context, mask, width - inset, height - inset, cornerRadius - inset / 2)
            context.strokeShape(shape)
          }}
        />
      )}
      {!photo && emptyFrames === 'button' && <EmptyMark width={width} height={height} />}
    </>
  )
}

/** The plus sign on a frame that has no photo yet. */
function EmptyMark({ width, height }: { width: number; height: number }) {
  const arm = Math.min(width, height, 160) / 14
  return (
    <Shape
      stroke="#ffffff"
      strokeWidth={Math.max(arm / 4, 1.5)}
      lineCap="round"
      opacity={0.9}
      listening={false}
      sceneFunc={(context, shape) => {
        context.beginPath()
        context.moveTo(-arm, 0)
        context.lineTo(arm, 0)
        context.moveTo(0, -arm)
        context.lineTo(0, arm)
        context.strokeShape(shape)
      }}
    />
  )
}

/** Drawn as one shape, so that strips which overlap do not darken each other when see-through. */
function TextBackdrop({ element }: { element: TextElement }) {
  const { background } = element
  if (!background) return null
  const blocks = backgroundBlocks(element)
  return (
    <Shape
      {...shadowAttributes(element)}
      fill={background.color}
      opacity={background.opacity}
      globalCompositeOperation={compositeOf(element.blend)}
      listening={false}
      sceneFunc={(context, shape) => {
        context.beginPath()
        for (const { x, y, width, height, radius } of blocks) {
          context.roundRect(x, y, width, height, Math.min(radius, width / 2, height / 2))
        }
        context.fillShape(shape)
      }}
    />
  )
}

function Body(props: { element: Element; photo: Photo | undefined; emptyFrames: EmptyFrames }) {
  const { element } = props
  const { width, height } = element
  const paint = {
    ...shadowAttributes(element),
    globalCompositeOperation: compositeOf(element.blend),
  }
  const box = { x: -width / 2, y: -height / 2, width, height }
  switch (element.type) {
    case 'photo':
      return <PhotoBody {...props} element={element} />
    case 'text':
      return (
        <>
          {/* Lets the whole text box be grabbed, not just the letters. */}
          <Rect {...box} fill="transparent" />
          <TextBackdrop element={element} />
          <Text
            {...(element.background ? {} : paint)}
            {...textAttributes(element)}
            listening={false}
          />
        </>
      )
    case 'shape':
      return element.shape === 'ellipse' ? (
        <Ellipse {...paint} radiusX={width / 2} radiusY={height / 2} fill={element.fill} />
      ) : (
        <Rect {...paint} {...box} cornerRadius={element.cornerRadius} fill={element.fill} />
      )
  }
}

interface ElementViewProps {
  element: Element
  photo: Photo | undefined
  emptyFrames: EmptyFrames
  draggable?: boolean
  events?: KonvaNodeEvents
}

export const ElementView = memo(function ElementView({
  element,
  photo,
  emptyFrames,
  draggable = false,
  events,
}: ElementViewProps) {
  return (
    <Group
      id={element.id}
      x={element.x}
      y={element.y}
      rotation={element.rotation}
      opacity={element.opacity}
      draggable={draggable}
      {...events}
    >
      {/* Invisible. Gives the resize handles the true size, whatever the element draws. */}
      <Rect
        x={-element.width / 2}
        y={-element.height / 2}
        width={element.width}
        height={element.height}
        listening={false}
      />
      <Body element={element} photo={photo} emptyFrames={emptyFrames} />
    </Group>
  )
})
