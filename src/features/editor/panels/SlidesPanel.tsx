import { ArrowLeft, ArrowRight, Copy, GripHorizontal, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { slideHeight } from '@/core/geometry'
import { deleteSlide, duplicateSlide, insertSlide, moveSlide } from '@/core/slides'
import { elementsIn } from '@/core/slicing'
import { MAX_SLIDES, SLIDE_WIDTH, type Doc } from '@/core/types'
import { fitRegion } from '@/core/viewport'
import { renderSlice } from '@/export/renderSlice'
import { useDoc, useEditor } from '@/state/editor'
import { usePhotos } from '@/state/photos'
import { Button, IconButton } from '@/ui/Button'
import { REORDER_HANDLE, REORDER_ITEM, useReorder } from '@/ui/useReorder'
import { useVisibleSlide } from './useVisibleSlide'

const CELL = 80
const THUMBNAIL = { width: 72, height: 90 }
/** Waits for edits to pause, so dragging on the canvas stays smooth while this panel is open. */
const REDRAW_DELAY = 120

export function SlidesPanel() {
  const doc = useDoc()
  const current = useVisibleSlide()
  const { apply } = useEditor.getState()
  const count = doc.slides.length
  const full = count >= MAX_SLIDES

  /** Brings a slide into view, which also makes it the one the buttons act on. */
  const show = (index: number) => {
    const { screen, setViewport } = useEditor.getState()
    const region = { x: index * SLIDE_WIDTH, y: 0, width: SLIDE_WIDTH, height: slideHeight(doc) }
    setViewport(fitRegion(region, screen, 32))
  }
  const change = (edit: (doc: Doc) => Doc, next: number) => {
    apply(edit)
    show(next)
  }
  const move = (from: number, to: number) => change((target) => moveSlide(target, from, to), to)

  const { list, itemProps, handleProps } = useReorder({
    axis: 'x',
    size: CELL,
    count,
    onMove: move,
  })
  useEffect(() => {
    list.current?.children[current]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [list, current, count])

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <ul ref={list} aria-label="Slides" className="flex overflow-x-auto overscroll-contain">
        {doc.slides.map((slide, index) => (
          <li
            key={slide.id}
            {...itemProps(index)}
            className={`flex shrink-0 flex-col items-center justify-end rounded-lg bg-panel pt-1 ${REORDER_ITEM}`}
          >
            <button
              type="button"
              aria-label={`Go to slide ${index + 1}`}
              aria-pressed={index === current}
              onClick={() => show(index)}
              className="outline-2 outline-transparent aria-pressed:outline-accent"
            >
              <Thumbnail doc={doc} index={index} />
            </button>
            <button
              type="button"
              aria-label={`Move slide ${index + 1}. Use the left and right arrow keys`}
              {...handleProps(index)}
              className={`flex h-9 w-full items-center justify-center gap-1 text-xs text-muted ${REORDER_HANDLE}`}
            >
              {index + 1}
              <GripHorizontal size={16} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-1.5">
        <Button
          disabled={full}
          aria-label="Add a slide after this one"
          className="mr-auto"
          onClick={() => change((target) => insertSlide(target, current + 1), current + 1)}
        >
          <Plus size={18} aria-hidden /> Add
        </Button>
        <IconButton
          icon={Copy}
          label="Duplicate slide"
          disabled={full}
          onClick={() => change((target) => duplicateSlide(target, current), current + 1)}
        />
        <IconButton
          icon={ArrowLeft}
          label="Move slide left"
          disabled={current === 0}
          onClick={() => move(current, current - 1)}
        />
        <IconButton
          icon={ArrowRight}
          label="Move slide right"
          disabled={current === count - 1}
          onClick={() => move(current, current + 1)}
        />
        <IconButton
          icon={Trash2}
          label="Delete slide"
          disabled={count === 1}
          onClick={() =>
            change((target) => deleteSlide(target, current), Math.min(current, count - 2))
          }
        />
      </div>
      <p className="text-sm text-muted">
        {full
          ? `Instagram allows up to ${MAX_SLIDES} slides.`
          : 'Photos move with the slide that holds their centre. Long strips stretch to fit.'}
      </p>
    </div>
  )
}

/** Drawn by the export renderer, and only redrawn when something on this slide changes. */
function Thumbnail({ doc, index }: { doc: Doc; index: number }) {
  const photos = usePhotos((state) => state.photos)
  const [url, setUrl] = useState<string>()
  const drawn = useRef<unknown[]>([])
  const height = slideHeight(doc)
  const scale = Math.min(THUMBNAIL.width / SLIDE_WIDTH, THUMBNAIL.height / height)

  useEffect(() => {
    const draw = () => {
      const rect = { x: index * SLIDE_WIDTH, y: 0, width: SLIDE_WIDTH, height }
      const inputs = [
        doc.slides.length,
        doc.background,
        doc.slides[index]!.background,
        height,
        index,
        photos,
        ...elementsIn(doc, rect),
      ]
      const before = drawn.current
      if (inputs.length === before.length && inputs.every((input, i) => input === before[i])) return
      drawn.current = inputs
      setUrl(renderSlice(doc, rect, scale * 2, photos, 'tone').toDataURL())
    }
    const timer = setTimeout(draw, drawn.current.length > 0 ? REDRAW_DELAY : 0)
    return () => clearTimeout(timer)
  }, [doc, index, height, photos, scale])

  return (
    <span
      className="block border border-line bg-wash"
      style={{ width: SLIDE_WIDTH * scale, height: height * scale }}
    >
      {url && <img src={url} alt="" draggable={false} className="size-full" />}
    </span>
  )
}
