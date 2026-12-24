import { useEffect, useRef } from 'react'
import { traceMask } from '@/canvas/masks'
import { paintLine } from '@/canvas/ShapeBody'
import { isLine } from '@/core/shapes'
import type { Mask, ShapeName } from '@/core/types'

interface ShapeStripProps<T extends ShapeName | Mask> {
  label: string
  shapes: { name: T; label: string }[]
  value: T
  onChange: (shape: T) => void
}

export function ShapeStrip<T extends ShapeName | Mask>({
  label,
  shapes,
  value,
  onChange,
}: ShapeStripProps<T>) {
  const list = useRef<HTMLUListElement>(null)
  const chosen = shapes.findIndex(({ name }) => name === value)
  useEffect(() => {
    list.current?.children[chosen]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [chosen])
  return (
    <ul ref={list} aria-label={label} className="flex gap-1 overflow-x-auto overscroll-contain p-1">
      {shapes.map(({ name, label: text }) => (
        <li key={name} className="shrink-0">
          <button
            type="button"
            aria-pressed={name === value}
            onClick={() => name !== value && onChange(name)}
            className="grid min-w-16 justify-items-center gap-1.5 rounded-lg px-2 py-2 text-xs whitespace-nowrap hover:bg-wash aria-pressed:bg-wash aria-pressed:text-accent"
          >
            <ShapeIcon shape={name} />
            {text}
          </button>
        </li>
      ))}
    </ul>
  )
}

const ICON = { width: 30, height: 36 }

/** Drawn by the code that draws the real frames, so an icon can never show the wrong shape. */
function ShapeIcon({ shape }: { shape: ShapeName | Mask }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const context = canvas.current!.getContext('2d')!
    const { width, height } = canvas.current!
    // Traced large and then shrunk, or stamps and film would have too few holes to recognise.
    const zoom = shape === 'stamp' || shape === 'torn' ? 2 : 1
    context.resetTransform()
    context.clearRect(0, 0, width, height)
    context.translate(width / 2, height / 2)
    context.scale(width / ICON.width / zoom, height / ICON.height / zoom)
    context.fillStyle = '#5c6669'
    if (shape !== 'film' && shape !== 'phone' && isLine(shape)) {
      const tall = shape === 'line-arrow' ? 14 : shape === 'line-wave' ? 9 : 3
      return paintLine(context, shape, ICON.width - 2, tall, '#5c6669')
    }
    traceMask(context, shape, (ICON.width - 2) * zoom, (ICON.height - 2) * zoom, 0)
    context.fill()
  }, [shape])
  return (
    <canvas ref={canvas} width={ICON.width * 3} height={ICON.height * 3} style={ICON} aria-hidden />
  )
}
