import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { moveElements } from '@/core/groups'
import { useEditor } from '@/state/editor'
import { IconButton } from '@/ui/Button'

const DIRECTIONS = [
  { icon: ArrowLeft, label: 'Nudge left', x: -1, y: 0 },
  { icon: ArrowUp, label: 'Nudge up', x: 0, y: -1 },
  { icon: ArrowDown, label: 'Nudge down', x: 0, y: 1 },
  { icon: ArrowRight, label: 'Nudge right', x: 1, y: 0 },
]

const HOLD_DELAY = 350
const REPEAT_EVERY = 40

/** Moves things one px at a time, for when a finger is too big. Holding keeps going. */
export function NudgePad({ ids }: { ids: string[] }) {
  const { previewEdit, settle } = useEditor.getState()
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  /** However long it was held, it is one undo step. */
  const stop = () => {
    if (timer.current === undefined) return
    clearTimeout(timer.current)
    timer.current = undefined
    settle()
  }
  useEffect(
    () => () => {
      if (timer.current === undefined) return
      clearTimeout(timer.current)
      settle()
    },
    [settle],
  )

  return (
    <div role="group" aria-label="Nudge" className="flex items-center gap-1 text-sm">
      <span className="mr-auto">Nudge</span>
      {DIRECTIONS.map(({ icon, label, x, y }) => {
        const step = () => previewEdit((doc) => moveElements(doc, ids, x, y))
        const repeat = () => {
          step()
          timer.current = setTimeout(repeat, REPEAT_EVERY)
        }
        return (
          <IconButton
            key={label}
            icon={icon}
            label={label}
            className="touch-none border border-line select-none"
            onPointerDown={(event) => {
              if (event.button !== 0) return
              stop()
              // A finger that slides off the button still ends the hold when it lifts.
              event.currentTarget.setPointerCapture(event.pointerId)
              step()
              timer.current = setTimeout(repeat, HOLD_DELAY)
            }}
            onPointerUp={stop}
            onPointerCancel={stop}
            onLostPointerCapture={stop}
            // Long presses open a menu on Android.
            onContextMenu={(event) => event.preventDefault()}
            onClick={(event) => {
              // From the keyboard. Pointers have already moved it.
              if (event.detail !== 0) return
              step()
              settle()
            }}
          />
        )
      })}
    </div>
  )
}
