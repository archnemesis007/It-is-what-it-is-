import type Konva from 'konva'
import { memo } from 'react'
import { Ellipse, Group, Image, Rect, Shape, Text, type KonvaNodeEvents } from 'react-konva'
import { cropWindow, frameOnPhoto } from '@/core/crop'
import type { Rect as BarRect } from '@/core/geometry'
import { gradientLine } from '@/core/flow'
import { bodyColor, phoneCamera, windowOf } from '@/core/frames'
import { settingsOf } from '@/core/looks'
import { shadowOffset } from '@/core/shadow'
import { drawSticker, findSticker } from '@/core/stickers'
import type { BlendMode, Element, PhotoElement, StickerElement, TextElement } from '@/core/types'
import { CastShadow } from './CastShadow'
import { FlowBackdrop, FlowText } from './FlowText'
import { traceHole, traceInset, traceMask, traceWindow, windowRadius } from './masks'
import { paintOverlay } from './overlayArt'
import { paintSticker, traceTaps } from './paintSticker'
import type { Photo } from './photo'
import { backgroundBlocks, inkBox, outlineWidth, strokesOf, textAttributes } from './text'
import { useAdjusted } from './useAdjusted'

/**
 * Draws one element. The editor, preview, thumbnails and export all use this same component, which
 * is what guarantees that the export looks like the editor. Do not add a second renderer.
 */

/** hidden: exports. tone: a flat colour, for thumbnails. button: adds a plus, for the editor. */
export type EmptyFrames = 'hidden' | 'tone' | 'button'

const compositeOf = (blend: BlendMode): GlobalCompositeOperation =>
  blend === 'normal' ? 'source-over' : blend

/**
 * See-through and blended elements are drawn as one flat picture first. Otherwise each piece would fade or
 * blend on its own, and a photo would show through its own border.
 */
const isLayered = ({ opacity, blend }: Element) => opacity < 1 || blend !== 'normal'

/** A fitted photo with nothing around it. Its shadow follows the photo, not the empty frame. */
const isLoose = (element: Element) =>
  element.type === 'photo' &&
  !!element.assetId &&
  element.crop.fit &&
  element.border.width === 0 &&
  !bodyColor(element)

const castsApart = (element: Element) =>
  !!element.shadow &&
  (element.type === 'sticker' || element.type === 'text' || isLayered(element) || isLoose(element))

/** For solid elements, whose shadow can be drawn along with them. */
const shadowAttributes = (element: Element) => {
  const { shadow } = element
  if (!shadow || castsApart(element)) return undefined
  const { x, y } = shadowOffset(shadow)
  return {
    shadowColor: shadow.color,
    shadowOpacity: shadow.opacity,
    shadowBlur: shadow.blur,
    shadowOffsetX: x,
    shadowOffsetY: y,
  }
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
  const { width, height, mask, cornerRadius, border, crop, flipX, flipY } = element
  const window = windowOf(element)
  const image = useAdjusted(
    photo?.image,
    settingsOf(element),
    photo && {
      ...frameOnPhoto(crop, photo, window),
      // A mirrored photo leans the other way from its own point of view.
      angle: flipX === flipY ? crop.angle : -crop.angle,
    },
  )
  if (!photo && emptyFrames === 'hidden') return null
  const body = bodyColor(element)
  const outline = (context: Konva.Context) => traceMask(context, mask, width, height, cornerRadius)
  // Gaps around a fitted photo show the border's colour, or the slide if there is no border.
  const backed =
    (element.shadow && !castsApart(element)) || !photo || (crop.fit && (body || border.width > 0))
  const { source, place } = photo ? cropWindow(crop, photo, window) : NOTHING
  // Crop is worked out against the original's size; the image in hand may be a smaller proxy.
  const ratio = photo ? photo.image.width / photo.width : 1

  return (
    <>
      {backed && (
        <Shape
          {...shadowAttributes(element)}
          fill={photo ? (body ?? border.color) : element.placeholder}
          sceneFunc={(context, shape) => {
            outline(context)
            context.fillShape(shape)
          }}
        />
      )}
      {image && (
        <Group
          ref={unmeasured}
          clipFunc={(context) => {
            // By default browsers skip pixels when they shrink a photo, which makes grain and fine
            // detail look harsher on a small screen than in the exported file.
            context.setAttr('imageSmoothingQuality', 'high')
            if (body) traceWindow(context, mask, window, element)
            else outline(context)
          }}
        >
          <Group
            x={window.x + window.width / 2}
            y={window.y + window.height / 2}
            rotation={crop.angle}
            // Scaling about the centre mirrors the photo without moving it.
            scaleX={flipX ? -1 : 1}
            scaleY={flipY ? -1 : 1}
          >
            <Image
              {...place}
              image={image}
              crop={{
                x: source.x * ratio,
                y: source.y * ratio,
                width: source.width * ratio,
                height: source.height * ratio,
              }}
            />
          </Group>
        </Group>
      )}
      {body && (
        <Shape
          fill={body}
          sceneFunc={(context, shape) => {
            outline(context)
            // A hair smaller than the window, so that no gap shows where they meet.
            const inset = { x: window.x + 0.4, y: window.y + 0.4 }
            const size = { width: window.width - 0.8, height: window.height - 0.8 }
            traceHole(context, { ...inset, ...size }, windowRadius(mask, element))
            context.fillShape(shape)
          }}
        />
      )}
      {mask === 'phone' && (
        <Rect
          {...phoneCamera(window)}
          cornerRadius={Math.min(width, height)}
          fill={body!}
          listening={false}
        />
      )}
      {border.width > 0 && <BorderLines element={element} />}
      {!photo && emptyFrames === 'button' && <EmptyMark width={width} height={height} />}
    </>
  )
}

/**
 * Konva measures a clipped group by everything in it, so a turned photo would make the selection box
 * bigger than its frame. An empty size leaves it out.
 */
const unmeasured = (node: Konva.Group | null) => {
  if (node) node.getClientRect = () => EMPTY
}

const EMPTY = { x: 0, y: 0, width: 0, height: 0 }
const NOTHING = { source: EMPTY, place: EMPTY }

/** Drawn at twice its width and clipped to the frame, so it follows any shape from the inside. */
function BorderLines({ element }: { element: PhotoElement }) {
  const { width, height, cornerRadius, border } = element
  // Around the film, not around each of its holes.
  const mask = element.mask === 'film' ? 'rect' : element.mask
  const double = border.style === 'double'
  const line = double ? border.width / 3 : border.width
  const paint = {
    stroke: border.color,
    listening: false,
  }
  return (
    <>
      <Group
        clipFunc={(context) => traceMask(context, mask, width, height, cornerRadius)}
        listening={false}
      >
        <Shape
          {...paint}
          strokeWidth={line * 2}
          dash={border.style === 'dashed' ? [line * 2.4, line * 1.6] : undefined}
          sceneFunc={(context, shape) => {
            traceMask(context, mask, width, height, cornerRadius)
            context.strokeShape(shape)
          }}
        />
      </Group>
      {double && (
        <Shape
          {...paint}
          strokeWidth={line}
          sceneFunc={(context, shape) => {
            // A smaller stamp or tear would not line up with the outer one.
            const inner = ['stamp', 'torn'].includes(mask) ? 'rect' : mask
            traceInset(context, inner, width, height, cornerRadius, line * 2.5)
            context.strokeShape(shape)
          }}
        />
      )}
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
  if (element.flow !== 'straight' && background.style !== 'box') {
    return <FlowBackdrop element={element} />
  }
  const blocks = backgroundBlocks(element)
  return (
    <Shape
      fill={background.color}
      opacity={background.opacity}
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

/** The letters and the lines under and through them. */
function Lettering({ element }: { element: TextElement }) {
  const { color, outline, gradient } = element
  const attributes = { ...textAttributes(element), listening: false }
  const { under, through } = strokesOf(element)
  const reach = outlineWidth(element)
  const ends = gradient && gradientLine(inkBox(element), gradient.angle)
  /** For a shape that starts at `x`, `y`, so that one gradient runs across all of them. */
  const fillFrom = (x: number, y: number) =>
    ends && {
      fillPriority: 'linear-gradient',
      fillLinearGradientStartPoint: { x: ends.start.x - x, y: ends.start.y - y },
      fillLinearGradientEndPoint: { x: ends.end.x - x, y: ends.end.y - y },
      fillLinearGradientColorStops: [0, color, 1, gradient.color],
    }
  const bars = (rows: BarRect[], fill?: string, grow = 0) =>
    rows.map(({ x, y, width, height }, i) => (
      <Rect
        key={i}
        x={x - grow}
        y={y - grow}
        width={width + grow * 2}
        height={height + grow * 2}
        cornerRadius={grow}
        fill={fill ?? color}
        {...(!fill && fillFrom(x, y))}
        listening={false}
      />
    ))
  return (
    <>
      {/* All of the outline first: drawn letter by letter, it would cover the letter before. */}
      {outline && reach > 0 && (
        <>
          {bars([...under, ...through], outline.color, reach)}
          <Text
            {...attributes}
            fill={outline.color}
            stroke={outline.color}
            strokeWidth={reach * 2}
            lineJoin="round"
          />
        </>
      )}
      {bars(under)}
      <Text {...attributes} {...fillFrom(attributes.x, attributes.y)} />
      {bars(through)}
    </>
  )
}

function StickerBody({ element }: { element: StickerElement }) {
  const { width, height, flipX, flipY } = element
  return (
    <Shape
      width={width}
      height={height}
      offsetX={width / 2}
      offsetY={height / 2}
      scaleX={flipX ? -1 : 1}
      scaleY={flipY ? -1 : 1}
      sceneFunc={({ _context: context }) => {
        const drawing = drawSticker(element)
        if (drawing) paintSticker(context, drawing, element.colors)
      }}
      hitFunc={({ _context: context }, { colorKey }) => {
        if (findSticker(element.sticker)?.hollow) return traceTaps(context, element, colorKey)
        // The whole box, as a thin arrow is hard to hit.
        context.fillStyle = colorKey
        context.fillRect(0, 0, width, height)
      }}
    />
  )
}

function Body(props: { element: Element; photo: Photo | undefined; emptyFrames: EmptyFrames }) {
  const { element } = props
  const { width, height } = element
  const paint = {
    ...shadowAttributes(element),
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
          {element.flow === 'straight' ? (
            <Lettering element={element} />
          ) : (
            <FlowText element={element} />
          )}
        </>
      )
    case 'sticker':
      return <StickerBody element={element} />
    case 'overlay':
      return (
        <Shape
          width={width}
          height={height}
          offsetX={width / 2}
          offsetY={height / 2}
          scaleX={element.flipX ? -1 : 1}
          scaleY={element.flipY ? -1 : 1}
          sceneFunc={({ _context: context }) => paintOverlay(context, element)}
          hitFunc={({ _context: context }, { colorKey }) => {
            context.fillStyle = colorKey
            context.fillRect(0, 0, width, height)
          }}
        />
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
  /** Off for overlays that are not selected, so taps reach what is behind them. */
  listening?: boolean
}

export const ElementView = memo(function ElementView({
  element,
  photo,
  emptyFrames,
  draggable = false,
  events,
  listening = true,
}: ElementViewProps) {
  return (
    <Group
      id={element.id}
      x={element.x}
      y={element.y}
      rotation={element.rotation}
      draggable={draggable}
      listening={listening}
      {...events}
    >
      {element.shadow && castsApart(element) && (
        <CastShadow element={element} shadow={element.shadow} />
      )}
      <Group
        isolated={isLayered(element)}
        opacity={element.opacity}
        globalCompositeOperation={compositeOf(element.blend)}
      >
        <Group name="body">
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
      </Group>
    </Group>
  )
})
