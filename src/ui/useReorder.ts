import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { clamp } from '@/core/geometry'

/** Dragging this close to an end of the list scrolls it. */
const SCROLL_ZONE = 40

const AXES = {
  x: {
    client: 'clientX',
    scroll: 'scrollLeft',
    start: 'left',
    end: 'right',
    back: 'ArrowLeft',
    forward: 'ArrowRight',
  },
  y: {
    client: 'clientY',
    scroll: 'scrollTop',
    start: 'top',
    end: 'bottom',
    back: 'ArrowUp',
    forward: 'ArrowDown',
  },
} as const

interface Options {
  axis: keyof typeof AXES
  /** Distance from one item to the next, in px. Every item takes the same space. */
  size: number
  count: number
  /** Called once, when the drag ends or an arrow key is pressed. */
  onMove: (from: number, to: number) => void
}

interface Drag {
  from: number
  to: number
  /** How far the item has been carried from its slot, in px. */
  offset: number
}

/** Drag to reorder a scrolling list by a handle, with mouse, finger or arrow keys. */
export function useReorder({ axis, size, count, onMove }: Options) {
  const names = AXES[axis]
  const last = count - 1
  const list = useRef<HTMLUListElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const gesture = useRef<{ stop: (save: boolean) => void; pointer: number } | null>(null)

  useEffect(() => () => gesture.current?.stop(false), [])

  const start = (event: PointerEvent<HTMLElement>, from: number) => {
    if (event.button !== 0 || gesture.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const box = list.current!
    const began = { pointer: event[names.client], scroll: box[names.scroll] }
    let current: Drag = { from, to: from, offset: 0 }
    let frame = 0

    // Runs every frame, not on every move, so the list keeps scrolling while the finger is still.
    const step = () => {
      const { pointer } = gesture.current!
      const edges = box.getBoundingClientRect()
      if (pointer < edges[names.start] + SCROLL_ZONE) box[names.scroll] -= 6
      else if (pointer > edges[names.end] - SCROLL_ZONE) box[names.scroll] += 6
      const offset = clamp(
        pointer - began.pointer + box[names.scroll] - began.scroll,
        -from * size,
        (last - from) * size,
      )
      if (offset !== current.offset) {
        current = { from, to: from + Math.round(offset / size), offset }
        setDrag(current)
      }
      frame = requestAnimationFrame(step)
    }
    gesture.current = {
      pointer: began.pointer,
      stop: (save) => {
        cancelAnimationFrame(frame)
        gesture.current = null
        setDrag(null)
        if (save && current.to !== from) onMove(from, current.to)
      },
    }
    frame = requestAnimationFrame(step)
  }

  const moveByKey = (event: KeyboardEvent<HTMLElement>, from: number) => {
    const by = { [names.back]: -1, [names.forward]: 1 }[event.key]
    if (!by) return
    // Otherwise the editor's own arrow keys would nudge the selected element too.
    event.preventDefault()
    event.stopPropagation()
    const to = clamp(from + by, 0, last)
    if (to === from) return
    const handle = event.currentTarget
    flushSync(() => onMove(from, to))
    // Moving the item in the page drops focus, which would end a run of key presses.
    handle.focus()
    handle.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  /** How far to draw an item from its slot, to make way for the one being dragged. */
  const shiftOf = (index: number) => {
    if (!drag) return 0
    if (index === drag.from) return drag.offset
    if (index > drag.from && index <= drag.to) return -size
    if (index < drag.from && index >= drag.to) return size
    return 0
  }

  return {
    list,
    itemProps: (index: number) => ({
      style: {
        [axis === 'x' ? 'width' : 'height']: size,
        transform: drag ? `translate${axis.toUpperCase()}(${shiftOf(index)}px)` : undefined,
      },
      'data-dragging': drag?.from === index || undefined,
      'data-shifting': (drag && drag.from !== index) || undefined,
    }),
    handleProps: (index: number) => ({
      onPointerDown: (event: PointerEvent<HTMLElement>) => start(event, index),
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (gesture.current) gesture.current.pointer = event[names.client]
      },
      onPointerUp: () => gesture.current?.stop(true),
      onPointerCancel: () => gesture.current?.stop(false),
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => moveByKey(event, index),
    }),
  }
}

/** Classes for each item: the dragged one floats above, and the others slide out of its way. */
export const REORDER_ITEM =
  'data-dragging:relative data-dragging:z-10 data-dragging:shadow-lg data-shifting:transition-transform motion-reduce:data-shifting:transition-none'
/** Classes for the handle. Without `touch-none`, the browser would scroll instead of dragging. */
export const REORDER_HANDLE = 'cursor-grab touch-none active:cursor-grabbing'
