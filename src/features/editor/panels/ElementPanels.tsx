import {
  Bold,
  ChevronRight,
  CaretsToAxisDashedHorizontal,
  CaretsToAxisDashedVertical,
  Italic,
  RotateCw,
  Strikethrough,
  Underline,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { fitText, loadTextFont, naturalWidth } from '@/canvas/text'
import { flip, moveLayers, quarterTurn, type LayerMove } from '@/core/elements'
import { canHaveChin, hasCorners } from '@/core/frames'
import { artboardSize } from '@/core/geometry'
import { isLight } from '@/core/palette'
import {
  SLIDE_WIDTH,
  type Element,
  type OverlayElement,
  type PhotoElement,
  type ShapeElement,
  type StickerElement,
  type TextBackground,
  type TextElement,
} from '@/core/types'
import { useDoc, useEditor } from '@/state/editor'
import { fontName, useFonts } from '@/state/fonts'
import { Button, IconButton } from '@/ui/Button'
import { Choice } from '@/ui/Choice'
import { ColorPicker } from '@/ui/ColorPicker'
import { Slider } from '@/ui/Slider'
import { FontLibrary } from '../FontLibrary'
import { NudgePad } from './NudgePad'
import { ShapeStrip } from './ShapeStrip'
import { useElementEdits } from './useElementEdits'
import { usePhotoColors } from './usePhotoColors'

export function FramePanel({ element }: { element: PhotoElement }) {
  const { set, preview, settle } = useElementEdits(element.id)
  const photoColors = usePhotoColors()
  const { border } = element
  return (
    <div className="grid gap-4">
      <ShapeStrip value={element.mask} onChange={(mask) => set({ mask })} />
      {hasCorners(element.mask) && (
        <Slider
          label="Corners"
          value={element.cornerRadius}
          min={0}
          max={Math.round(Math.min(element.width, element.height) / 2)}
          onChange={(cornerRadius) => preview({ cornerRadius })}
          onSettle={settle}
        />
      )}
      <Slider
        label="Border"
        value={border.width}
        min={0}
        max={40}
        onChange={(width) => preview({ border: { ...border, width } })}
        onSettle={settle}
      />
      {border.width > 0 && (
        <Choice
          label="Border style"
          value={border.style}
          onChange={(style) => set({ border: { ...border, style } })}
          options={[
            { value: 'solid', label: 'Solid' },
            { value: 'dashed', label: 'Dashed' },
            { value: 'double', label: 'Double' },
          ]}
        />
      )}
      {canHaveChin(element) && (
        <Slider
          label="Polaroid edge"
          value={border.chin}
          min={0}
          max={Math.round(element.height / 3)}
          onChange={(chin) => preview({ border: { ...border, chin } })}
          onSettle={settle}
        />
      )}
      {border.width > 0 && (
        <ColorPicker
          value={border.color}
          photoColors={photoColors}
          onPick={(color) => set({ border: { ...border, color } })}
          onPreview={(color) => preview({ border: { ...border, color } })}
          onSettle={settle}
        />
      )}
    </div>
  )
}

const STYLES = [
  { key: 'bold', icon: Bold, label: 'Bold' },
  { key: 'italic', icon: Italic, label: 'Italic' },
  { key: 'underline', icon: Underline, label: 'Underline' },
  { key: 'strike', icon: Strikethrough, label: 'Strikethrough' },
] as const

/** Stacked letters have nothing to draw a line under or through. */
const isLine = (key: string) => key === 'underline' || key === 'strike'

export function TextPanel({ element }: { element: TextElement }) {
  const { set, preview, settle } = useElementEdits(element.id)
  // Any of these can re-wrap the text, so the height is measured again with every change.
  const refit = (change: Partial<TextElement>) => fitText({ ...element, ...change })
  // The new font has to be loaded before it is measured. By then there may be newer changes to keep.
  const restyle = async (change: Partial<TextElement>) => {
    await loadTextFont({ ...element, ...change })
    const { elements } = useEditor.getState().history.present
    const latest = elements.find(({ id }) => id === element.id)
    if (latest?.type === 'text') set({ ...fitText({ ...latest, ...change }) })
  }
  const [fresh] = useState(element.text === 'Your text')
  const [choosing, setChoosing] = useState(false)
  const { added, refresh } = useFonts()
  useEffect(() => void refresh(), [refresh])
  return (
    <div className="grid gap-4">
      <textarea
        aria-label="Text"
        autoFocus
        rows={2}
        value={element.text}
        onFocus={(event) => fresh && event.target.select()}
        onChange={(event) => preview({ ...refit({ text: event.target.value }) })}
        onBlur={settle}
        // 16px stops iOS from zooming the page when the field is focused.
        className="w-full resize-none rounded-lg border border-line px-3 py-2 text-base"
      />
      <button
        type="button"
        onClick={() => setChoosing(true)}
        className="flex min-h-11 items-center gap-3 rounded-lg border border-line px-3 text-left text-sm hover:bg-wash"
      >
        Font
        <span
          className="min-w-0 flex-1 truncate text-right text-lg"
          style={{ fontFamily: `"${element.fontFamily}"` }}
        >
          {fontName(element.fontFamily, added)}
        </span>
        <ChevronRight size={18} aria-hidden className="text-muted" />
      </button>
      {choosing && (
        <FontLibrary
          value={element.fontFamily}
          sample={element.text}
          onClose={() => setChoosing(false)}
          onPick={(fontFamily) => {
            setChoosing(false)
            void restyle({ fontFamily })
          }}
        />
      )}
      <div role="group" aria-label="Style" className="flex gap-2">
        {STYLES.filter(({ key }) => element.flow !== 'stacked' || !isLine(key)).map(
          ({ key, icon, label }) => (
            <IconButton
              key={key}
              icon={icon}
              label={label}
              aria-pressed={element[key]}
              onClick={() => void restyle({ [key]: !element[key] })}
              className="border border-line aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-white"
            />
          ),
        )}
      </div>
      <Choice
        label="Letter case"
        value={element.letterCase}
        onChange={(letterCase) => void restyle({ letterCase })}
        options={[
          { value: 'typed', label: 'As typed' },
          { value: 'upper', label: 'UPPER' },
          { value: 'lower', label: 'lower' },
          { value: 'title', label: 'Title' },
        ]}
      />
      <Choice
        label="Alignment"
        value={element.align}
        // Justified letters are placed one by one, which can wrap differently.
        onChange={(align) => set({ ...refit({ align }) })}
        options={[
          { value: 'left', label: 'Left' },
          { value: 'center', label: 'Centre' },
          { value: 'right', label: 'Right' },
          { value: 'justify', label: 'Justify' },
        ]}
      />
      <Slider
        label="Size"
        value={element.fontSize}
        min={8}
        max={200}
        onChange={(fontSize) => preview({ ...refit({ fontSize }) })}
        onSettle={settle}
      />
      <Slider
        label="Letter spacing"
        value={element.letterSpacing}
        min={-4}
        max={30}
        step={0.5}
        format={(value) => value.toFixed(1)}
        onChange={(letterSpacing) => preview({ ...refit({ letterSpacing }) })}
        onSettle={settle}
      />
      <Slider
        label="Line height"
        value={element.lineHeight}
        min={0.7}
        max={2.5}
        step={0.05}
        format={(value) => value.toFixed(2)}
        onChange={(lineHeight) => preview({ ...refit({ lineHeight }) })}
        onSettle={settle}
      />
      <TextColor element={element} />
      <TextBackgroundControls element={element} refit={refit} />
    </div>
  )
}

function TextColor({ element }: { element: TextElement }) {
  const { set, preview, settle } = useElementEdits(element.id)
  const photoColors = usePhotoColors()
  const { color, gradient } = element
  const [end, setEnd] = useState<'start' | 'end'>('start')
  const second = gradient && end === 'end'
  const change = (next: string) =>
    second ? { gradient: { ...gradient, color: next } } : { color: next }
  return (
    <>
      <Choice
        label="Colours"
        value={gradient ? 'gradient' : 'one'}
        onChange={(kind) => {
          if (kind === 'one') set({ gradient: null })
          // Two dark or two light colours would look like one.
          else if (!gradient) {
            set({ gradient: { color: isLight(color) ? '#d1495b' : '#f0a63c', angle: 0 } })
          }
        }}
        options={[
          { value: 'one', label: 'One colour' },
          { value: 'gradient', label: 'Gradient' },
        ]}
      />
      {gradient && (
        <>
          <Slider
            label="Direction"
            value={gradient.angle}
            min={0}
            max={345}
            step={15}
            format={(angle) => `${angle}°`}
            onChange={(angle) => preview({ gradient: { ...gradient, angle } })}
            onSettle={settle}
          />
          <Choice
            label="Which colour to change"
            value={end}
            onChange={setEnd}
            options={[
              { value: 'start', label: 'From' },
              { value: 'end', label: 'To' },
            ]}
          />
        </>
      )}
      <ColorPicker
        value={second ? gradient.color : color}
        photoColors={photoColors}
        onPick={(next) => set(change(next))}
        onPreview={(next) => preview(change(next))}
        onSettle={settle}
      />
    </>
  )
}

/** Text that is not straight stays on the lines it was typed on, so it may have to shrink to fit. */
function reflow(element: TextElement, flow: TextElement['flow'], board: number): TextElement {
  if (flow === 'straight') {
    const straight = { ...element, flow }
    return fitText({ ...straight, width: Math.min(naturalWidth(straight), SLIDE_WIDTH - 40) })
  }
  const next = fitText({ ...element, flow })
  const room = flow === 'curved' ? Math.max(element.width, SLIDE_WIDTH - 60) / next.width : 1
  const scale = Math.min(1, room, (board * 0.9) / next.height)
  if (scale === 1) return next
  return fitText({
    ...next,
    fontSize: next.fontSize * scale,
    letterSpacing: next.letterSpacing * scale,
  })
}

export function CurvePanel({ element }: { element: TextElement }) {
  const { set, preview, settle } = useElementEdits(element.id)
  const board = artboardSize(useDoc()).height
  return (
    <div className="grid gap-4">
      <Choice
        label="Direction of the text"
        value={element.flow}
        onChange={(flow) => flow !== element.flow && set({ ...reflow(element, flow, board) })}
        options={[
          { value: 'straight', label: 'Straight' },
          { value: 'curved', label: 'Curved' },
          { value: 'stacked', label: 'Stacked' },
        ]}
      />
      {element.flow === 'curved' && (
        <Slider
          label="Bend"
          value={element.curve}
          min={-360}
          max={360}
          step={5}
          format={(curve) => `${curve}°`}
          onChange={(curve) => preview({ ...fitText({ ...element, curve }) })}
          onSettle={settle}
        />
      )}
      {element.flow !== 'straight' && (
        <p className="text-sm text-muted">
          Press Enter in the text to start a new {element.flow === 'curved' ? 'line' : 'column'}.
        </p>
      )}
    </div>
  )
}

const MAX_OUTLINE = 0.25

export function OutlinePanel({ element }: { element: TextElement }) {
  const { preview, set, settle } = useElementEdits(element.id)
  const photoColors = usePhotoColors()
  // Stands out from the letters, and from a white slide. Kept when the outline goes to zero and back.
  const [first] = useState(isLight(element.color) ? '#15181a' : '#f7e27a')
  const [last, setLast] = useState(element.outline?.color ?? first)
  const outline = element.outline ?? { width: 0, color: last }
  return (
    <div className="grid gap-4">
      <Slider
        label="Thickness"
        value={(outline.width / MAX_OUTLINE) * 100}
        min={0}
        max={100}
        onChange={(value) =>
          preview({
            outline: value > 0 ? { ...outline, width: (value / 100) * MAX_OUTLINE } : null,
          })
        }
        onSettle={settle}
      />
      <ColorPicker
        value={outline.color}
        photoColors={photoColors}
        onPick={(color) => {
          setLast(color)
          // Choosing a colour first is a way of asking for an outline.
          set({ outline: { width: outline.width || MAX_OUTLINE / 4, color } })
        }}
        onPreview={(color) => {
          setLast(color)
          preview({ outline: { width: outline.width || MAX_OUTLINE / 4, color } })
        }}
        onSettle={settle}
      />
    </div>
  )
}

function TextBackgroundControls({
  element,
  refit,
}: {
  element: TextElement
  refit: (change: Partial<TextElement>) => TextElement
}) {
  const { set, preview, settle } = useElementEdits(element.id)
  const photoColors = usePhotoColors()
  const { background } = element
  // Padding takes room from the text, so the height is measured again.
  const change = (next: Partial<TextBackground>) =>
    background ? { ...refit({ background: { ...background, ...next } }) } : {}
  const setStyle = (style: TextBackground['style'] | 'none') => {
    if (style === 'none') set({ ...refit({ background: null }) })
    else if (background) set(change({ style }))
    else {
      // Something that can be seen, and that the text can be read on.
      const color = isLight(element.color) ? '#15181a' : '#f7e27a'
      set({ ...refit({ background: { style, color, opacity: 1, padding: 0.25 } }) })
    }
  }
  return (
    <section aria-label="Text background" className="grid gap-4 border-t border-line pt-3">
      <h3 className="text-sm font-semibold">Behind the text</h3>
      <Choice
        label="Background style"
        value={background?.style ?? 'none'}
        onChange={setStyle}
        options={[
          { value: 'none', label: 'None' },
          { value: 'box', label: 'Box' },
          { value: 'pill', label: 'Pill' },
          { value: 'lines', label: 'Each line' },
        ]}
      />
      {background && (
        <>
          <Slider
            label="Padding"
            value={background.padding * 100}
            min={0}
            max={100}
            onChange={(value) => preview(change({ padding: value / 100 }))}
            onSettle={settle}
          />
          <Slider
            label="Opacity"
            value={background.opacity * 100}
            min={0}
            max={100}
            format={(value) => `${Math.round(value)}%`}
            onChange={(value) => preview(change({ opacity: value / 100 }))}
            onSettle={settle}
          />
          <ColorPicker
            value={background.color}
            photoColors={photoColors}
            onPick={(color) => set(change({ color }))}
            onPreview={(color) => preview(change({ color }))}
            onSettle={settle}
          />
        </>
      )}
    </section>
  )
}

export function ShapePanel({ element }: { element: ShapeElement }) {
  const { set, preview, settle } = useElementEdits(element.id)
  const photoColors = usePhotoColors()
  return (
    <div className="grid gap-4">
      <Choice
        label="Shape"
        value={element.shape}
        onChange={(shape) => set({ shape })}
        options={[
          { value: 'rect', label: 'Rectangle' },
          { value: 'ellipse', label: 'Oval' },
        ]}
      />
      {element.shape === 'rect' && (
        <Slider
          label="Corners"
          value={element.cornerRadius}
          min={0}
          max={Math.round(Math.min(element.width, element.height) / 2)}
          onChange={(cornerRadius) => preview({ cornerRadius })}
          onSettle={settle}
        />
      )}
      <ColorPicker
        value={element.fill}
        photoColors={photoColors}
        onPick={(fill) => set({ fill })}
        onPreview={(fill) => preview({ fill })}
        onSettle={settle}
      />
    </div>
  )
}

const MOVES: { move: LayerMove; label: string }[] = [
  { move: 'front', label: 'To front' },
  { move: 'forward', label: 'Forward' },
  { move: 'backward', label: 'Backward' },
  { move: 'back', label: 'To back' },
]

/** Empty frames have nothing to mirror, and a mirrored date or number could not be read. */
const canFlip = (element: Element): element is PhotoElement | StickerElement | OverlayElement =>
  (element.type === 'photo' && !!element.assetId) ||
  element.type === 'overlay' ||
  (element.type === 'sticker' && element.date === null && element.number === null)

export function ArrangePanel({ element }: { element: Element }) {
  const { set, preview, settle } = useElementEdits(element.id)
  const { apply } = useEditor.getState()
  return (
    <div className="grid gap-4">
      <NudgePad ids={[element.id]} />
      <div className="flex flex-wrap gap-2">
        {MOVES.map(({ move, label }) => (
          <Button key={move} onClick={() => apply((doc) => moveLayers(doc, [element.id], move))}>
            {label}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {canFlip(element) && (
          <>
            <Button onClick={() => set(flip(element, true))}>
              <CaretsToAxisDashedVertical size={18} aria-hidden /> Flip across
            </Button>
            <Button onClick={() => set(flip(element, false))}>
              <CaretsToAxisDashedHorizontal size={18} aria-hidden /> Flip down
            </Button>
          </>
        )}
        <Button onClick={() => set({ rotation: quarterTurn(element) })}>
          <RotateCw size={18} aria-hidden /> Turn 90°
        </Button>
      </div>
      <Slider
        label="Opacity"
        value={element.opacity * 100}
        min={0}
        max={100}
        format={(value) => `${Math.round(value)}%`}
        onChange={(value) => preview({ opacity: value / 100 })}
        onSettle={settle}
      />
    </div>
  )
}
