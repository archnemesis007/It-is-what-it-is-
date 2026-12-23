import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  type LucideIcon,
} from 'lucide-react'
import { moveLayers } from '@/core/elements'
import { alignElements, spaceEvenly, unitsOf, type Alignment } from '@/core/groups'
import { useDoc, useEditor } from '@/state/editor'
import { Button, IconButton } from '@/ui/Button'
import { NudgePad } from './NudgePad'

const ALIGNMENTS: { value: Alignment; icon: LucideIcon; label: string }[] = [
  { value: 'left', icon: AlignStartVertical, label: 'Align left edges' },
  { value: 'centre', icon: AlignCenterVertical, label: 'Align centres in a column' },
  { value: 'right', icon: AlignEndVertical, label: 'Align right edges' },
  { value: 'top', icon: AlignStartHorizontal, label: 'Align top edges' },
  { value: 'middle', icon: AlignCenterHorizontal, label: 'Align centres in a row' },
  { value: 'bottom', icon: AlignEndHorizontal, label: 'Align bottom edges' },
]

/** Lines up, spaces and stacks several elements. */
export function GroupPanel({ ids }: { ids: string[] }) {
  const doc = useDoc()
  const { apply } = useEditor.getState()
  const units = unitsOf(doc, ids).length
  return (
    <div className="grid gap-3">
      <NudgePad ids={ids} />
      <div role="group" aria-label="Align" className="flex flex-wrap gap-1">
        {ALIGNMENTS.map(({ value, icon, label }) => (
          <IconButton
            key={value}
            icon={icon}
            label={label}
            disabled={units < 2}
            onClick={() => apply((target) => alignElements(target, ids, value))}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={units < 3}
          onClick={() => apply((target) => spaceEvenly(target, ids, 'x'))}
        >
          <AlignHorizontalSpaceAround size={18} aria-hidden /> Space across
        </Button>
        <Button
          disabled={units < 3}
          onClick={() => apply((target) => spaceEvenly(target, ids, 'y'))}
        >
          <AlignVerticalSpaceAround size={18} aria-hidden /> Space down
        </Button>
        <Button onClick={() => apply((target) => moveLayers(target, ids, 'front'))}>
          To front
        </Button>
        <Button onClick={() => apply((target) => moveLayers(target, ids, 'back'))}>To back</Button>
      </div>
      {units < 3 && (
        <p className="text-sm text-muted">Spacing needs three or more unlocked things.</p>
      )}
    </div>
  )
}
