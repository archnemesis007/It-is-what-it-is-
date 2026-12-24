import { Minus, Plus, Smartphone, Square } from 'lucide-react'
import { useState } from 'react'
import { createDoc } from '@/core/factory'
import { MAX_SLIDES, type Doc, type Ratio } from '@/core/types'
import { Button, IconButton } from '@/ui/Button'
import { Choice } from '@/ui/Choice'
import { Dialog } from '@/ui/Dialog'
import { RATIO_OPTIONS } from '../ratios'

interface CreateDialogProps {
  onCreate: (name: string, doc: Doc) => void
  onClose: () => void
}

export function CreateDialog({ onCreate, onClose }: CreateDialogProps) {
  const [mode, setMode] = useState<Doc['mode']>('carousel')
  const [ratio, setRatio] = useState<Ratio>('4:5')
  const [slideCount, setSlideCount] = useState(3)
  const [rows, setRows] = useState(1)

  const create = () =>
    mode === 'carousel'
      ? onCreate('Untitled carousel', createDoc({ ratio, slideCount }))
      : onCreate('Untitled grid', createDoc({ mode, ratio: '3:4', slideCount: 3, rows }))

  return (
    <Dialog title="New blank project" onClose={onClose}>
      <div className="grid gap-5">
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => onCreate('Untitled post', createDoc({ slideCount: 1 }))}>
            <Square size={18} aria-hidden /> Single post
          </Button>
          <Button
            onClick={() => onCreate('Untitled story', createDoc({ ratio: '9:16', slideCount: 1 }))}
          >
            <Smartphone size={18} aria-hidden /> Story
          </Button>
        </div>
        <Choice
          label="Type"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'carousel', label: 'Carousel' },
            { value: 'grid', label: 'Profile grid' },
          ]}
        />
        {mode === 'carousel' ? (
          <>
            <div className="grid gap-2">
              <p className="text-sm font-semibold">Slide shape</p>
              <Choice
                label="Slide shape"
                value={ratio}
                onChange={setRatio}
                options={RATIO_OPTIONS}
              />
            </div>
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Slides</p>
              <div className="flex items-center gap-1">
                <IconButton
                  icon={Minus}
                  label="Fewer slides"
                  disabled={slideCount <= 1}
                  onClick={() => setSlideCount(slideCount - 1)}
                />
                <output className="w-8 text-center tabular-nums">{slideCount}</output>
                <IconButton
                  icon={Plus}
                  label="More slides"
                  disabled={slideCount >= MAX_SLIDES}
                  onClick={() => setSlideCount(slideCount + 1)}
                />
              </div>
            </div>
          </>
        ) : (
          <div className="grid gap-2">
            <p className="text-sm font-semibold">Grid size</p>
            <Choice
              label="Grid size"
              value={rows}
              onChange={setRows}
              options={[1, 2, 3].map((value) => ({ value, label: `3 × ${value}` }))}
            />
            <p className="text-sm text-muted">
              Splits one picture across {rows * 3} separate posts, sized 3:4 to match profile tiles.
            </p>
          </div>
        )}
        <Button variant="primary" onClick={create}>
          Create
        </Button>
      </div>
    </Dialog>
  )
}
