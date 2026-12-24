import { useEffect, useRef } from 'react'
import { traceMask } from '@/canvas/masks'
import type { Mask } from '@/core/types'

const SHAPES: { mask: Mask; label: string }[] = [
  { mask: 'rect', label: 'Rectangle' },
  { mask: 'ellipse', label: 'Oval' },
  { mask: 'arch', label: 'Arch' },
  { mask: 'heart', label: 'Heart' },
  { mask: 'star', label: 'Star' },
  { mask: 'blob', label: 'Blob' },
  { mask: 'diamond', label: 'Diamond' },
  { mask: 'hexagon', label: 'Hexagon' },
  { mask: 'torn', label: 'Torn paper' },
  { mask: 'stamp', label: 'Stamp' },
  { mask: 'film', label: 'Film' },
  { mask: 'phone', label: 'Phone' },
]

interface ShapeStripProps {
  value: Mask
  onChange: (mask: Mask) => void
}

export function ShapeStrip({ value, onChange }: ShapeStripProps) {
  const list = useRef<HTMLUListElement>(null)
  const chosen = SHAPES.findIndex(({ mask }) => mask === value)
  useEffect(() => {
    list.current?.children[chosen]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [chosen])
  return (
    <ul
      ref={list}
      aria-label="Frame shape"
      className="flex gap-1 overflow-x-auto overscroll-contain p-1"
    >
      {SHAPES.map(({ mask, label }) => (
        <li key={mask} className="shrink-0">
          <button
            type="button"
            aria-pressed={mask === value}
            onClick={() => mask !== value && onChange(mask)}
            className="grid min-w-16 justify-items-center gap-1.5 rounded-lg px-2 py-2 text-xs whitespace-nowrap hover:bg-wash aria-pressed:bg-wash aria-pressed:text-accent"
          >
            <ShapeIcon mask={mask} />
            {label}
          </button>
        </li>
      ))}
    </ul>
  )
}

const ICON = { width: 30, height: 36 }

/** Drawn by the code that draws the real frames, so an icon can never show the wrong shape. */
function ShapeIcon({ mask }: { mask: Mask }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const context = canvas.current!.getContext('2d')!
    const { width, height } = canvas.current!
    // Traced large and then shrunk, or stamps and film would have too few holes to recognise.
    const zoom = mask === 'stamp' || mask === 'torn' ? 2 : 1
    context.resetTransform()
    context.clearRect(0, 0, width, height)
    context.translate(width / 2, height / 2)
    context.scale(width / ICON.width / zoom, height / ICON.height / zoom)
    context.fillStyle = '#5c6669'
    traceMask(context, mask, (ICON.width - 2) * zoom, (ICON.height - 2) * zoom, 0)
    context.fill()
  }, [mask])
  return (
    <canvas ref={canvas} width={ICON.width * 3} height={ICON.height * 3} style={ICON} aria-hidden />
  )
}
