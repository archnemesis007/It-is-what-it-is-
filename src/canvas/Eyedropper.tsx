import type Konva from 'konva'
import { useEffect, useState, type PointerEvent, type RefObject } from 'react'
import { useBackButton } from '@/platform/back'
import { useEyedropper } from '@/state/eyedropper'

interface Sample {
  x: number
  y: number
  /** Null outside the slides. */
  color: string | null
}

const hex = (data: Uint8ClampedArray) =>
  `#${[...data.slice(0, 3)].map((value) => value.toString(16).padStart(2, '0')).join('')}`

/** Covers the canvas while a colour is being chosen, so that nothing under the finger moves. */
export function Eyedropper({ layer }: { layer: RefObject<Konva.Layer | null> }) {
  const receive = useEyedropper((state) => state.receive)
  return receive && <Lens layer={layer} receive={receive} />
}

function Lens({
  layer,
  receive,
}: {
  layer: RefObject<Konva.Layer | null>
  receive: (color: string) => void
}) {
  const [sample, setSample] = useState<Sample>()
  const { stop } = useEyedropper.getState()
  useBackButton(stop)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      stop()
    }
    window.addEventListener('keydown', onKeyDown, { capture: true })
    return () => {
      window.removeEventListener('keydown', onKeyDown, { capture: true })
      stop()
    }
  }, [stop])

  const read = (event: PointerEvent<HTMLDivElement>): Sample => {
    const box = event.currentTarget.getBoundingClientRect()
    const [x, y] = [event.clientX - box.left, event.clientY - box.top]
    const canvas = layer.current!.getCanvas()
    const ratio = canvas.getPixelRatio()
    // Everything on the slides is in this one layer. Handles and guides are in another.
    const { data } = canvas._canvas
      .getContext('2d')!
      .getImageData(Math.round(x * ratio), Math.round(y * ratio), 1, 1)
    return { x, y, color: data[3]! < 255 ? null : hex(data) }
  }

  return (
    <div
      data-testid="eyedropper"
      className="absolute inset-0 cursor-crosshair touch-none"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        setSample(read(event))
      }}
      onPointerMove={(event) => {
        if (event.pointerType === 'mouse' || event.buttons > 0) setSample(read(event))
      }}
      onPointerUp={(event) => {
        const { color } = read(event)
        if (!color) return setSample(undefined)
        stop()
        receive(color)
      }}
      onPointerCancel={() => setSample(undefined)}
    >
      <p
        role="status"
        className="pointer-events-none absolute inset-x-4 top-4 mx-auto w-fit rounded-lg bg-ink px-4 py-2.5 text-center text-sm text-white"
      >
        Drag to a colour, then let go
      </p>
      {sample?.color && (
        // Above the finger, which would hide it.
        <span
          className="pointer-events-none absolute size-16 -translate-x-1/2 rounded-full border-4 border-white shadow-lg outline-1 outline-black/30"
          style={{
            left: sample.x,
            top: sample.y < 100 ? sample.y + 36 : sample.y - 100,
            background: sample.color,
          }}
        />
      )}
    </div>
  )
}
