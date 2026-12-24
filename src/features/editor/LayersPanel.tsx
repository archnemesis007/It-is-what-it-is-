import { Eye, EyeOff, GripVertical, Lock, LockOpen, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Photo } from '@/canvas/photo'
import { moveLayerTo, removeElements } from '@/core/elements'
import { slideIndexAt } from '@/core/geometry'
import { findOverlay } from '@/core/overlays'
import { LINES, SHAPES } from '@/core/shapes'
import { findSticker } from '@/core/stickers'
import type { Doc, Element } from '@/core/types'
import { renderElement } from '@/export/renderSlice'
import { useDoc, useEditor } from '@/state/editor'
import { usePhotos } from '@/state/photos'
import { IconButton } from '@/ui/Button'
import { REORDER_HANDLE, REORDER_ITEM, useReorder } from '@/ui/useReorder'

const ROW = 56
const THUMBNAIL = 40

function nameOf(element: Element): string {
  switch (element.type) {
    case 'photo':
      return element.assetId ? 'Photo' : 'Empty frame'
    case 'text':
      return element.text.trim().replace(/\s+/g, ' ') || 'Empty text'
    case 'sticker':
      return findSticker(element.sticker)?.name ?? 'Sticker'
    case 'overlay':
      return findOverlay(element.overlay)?.name ?? 'Overlay'
    case 'shape':
      return [...SHAPES, ...LINES].find(({ name }) => name === element.shape)?.label ?? 'Shape'
  }
}

/** Moves the canvas only if the element's centre is out of sight. */
function reveal(element: Element) {
  const { viewport, screen, setViewport } = useEditor.getState()
  const x = element.x * viewport.scale + viewport.x
  const y = element.y * viewport.scale + viewport.y
  if (x > 0 && x < screen.width && y > 0 && y < screen.height) return
  setViewport({
    ...viewport,
    x: viewport.x + screen.width / 2 - x,
    y: viewport.y + screen.height / 2 - y,
  })
}

/** Every element, front to back. The first row is the one on top. */
export function LayersPanel({ onClose }: { onClose: () => void }) {
  const doc = useDoc()
  const selectedIds = useEditor((state) => state.selectedIds)
  const selecting = useEditor((state) => state.selecting)
  const photos = usePhotos((state) => state.photos)
  const { apply, selectOnly, toggle, patch } = useEditor.getState()

  const layers = doc.elements.toReversed()
  const last = layers.length - 1
  const { list, itemProps, handleProps } = useReorder({
    axis: 'y',
    size: ROW,
    count: layers.length,
    // Rows run front to back; the document runs back to front.
    onMove: (from, to) => apply((target) => moveLayerTo(target, layers[from]!.id, last - to)),
  })

  useEffect(() => {
    list.current?.querySelector('[data-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [list, selectedIds])

  return (
    <aside
      aria-label="Layers"
      className="flex h-[40dvh] shrink-0 flex-col border-t border-line bg-panel sm:h-auto sm:w-80 sm:border-t-0 sm:border-l"
    >
      <div className="flex items-center justify-between py-1 pr-2 pl-4">
        <h2 className="text-sm font-semibold">Layers</h2>
        <IconButton icon={X} label="Close layers" onClick={onClose} />
      </div>
      {layers.length === 0 && (
        <p className="px-4 py-2 text-sm text-muted">
          Nothing here yet. Photos, text, shapes, stickers and overlays you add will be listed front
          to back.
        </p>
      )}
      <ul ref={list} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {layers.map((element, row) => {
          const name = nameOf(element)
          const isSelected = selectedIds.includes(element.id)
          return (
            <li
              key={element.id}
              data-selected={isSelected}
              {...itemProps(row)}
              className={`flex items-center pr-1 ${isSelected ? 'bg-wash' : 'bg-panel'} ${REORDER_ITEM}`}
            >
              <button
                type="button"
                aria-label={`Move ${name}. Use the up and down arrow keys`}
                {...handleProps(row)}
                className={`grid h-full w-9 shrink-0 place-items-center text-muted ${REORDER_HANDLE}`}
              >
                <GripVertical size={18} aria-hidden />
              </button>
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={(event) => {
                  if (selecting || event.shiftKey || event.metaKey || event.ctrlKey) {
                    toggle(element.id)
                    return
                  }
                  selectOnly(element.id, true)
                  reveal(element)
                }}
                className={`flex h-full min-w-0 flex-1 items-center gap-3 text-left ${
                  element.hidden ? 'opacity-45' : ''
                }`}
              >
                <Thumbnail
                  element={element}
                  photo={
                    element.type === 'photo' && element.assetId
                      ? photos.get(element.assetId)
                      : undefined
                  }
                />
                <span className="min-w-0">
                  <span className="block truncate text-sm">{name}</span>
                  <Whereabouts doc={doc} element={element} />
                </span>
              </button>
              <IconButton
                icon={element.locked ? Lock : LockOpen}
                label={`${element.locked ? 'Unlock' : 'Lock'} ${name}`}
                className={`w-9 ${element.locked ? 'text-accent' : 'text-muted'}`}
                onClick={() => patch(element.id, { locked: !element.locked })}
              />
              <IconButton
                icon={element.hidden ? EyeOff : Eye}
                label={`${element.hidden ? 'Show' : 'Hide'} ${name}`}
                className={`w-9 ${element.hidden ? 'text-accent' : 'text-muted'}`}
                onClick={() => patch(element.id, { hidden: !element.hidden })}
              />
              <IconButton
                icon={Trash2}
                label={`Delete ${name}`}
                className="w-9 text-muted"
                disabled={element.locked}
                onClick={() => apply((target) => removeElements(target, [element.id]))}
              />
            </li>
          )
        })}
      </ul>
    </aside>
  )
}

/** Which slide it is on, and which group it is in. */
function Whereabouts({ doc, element }: { doc: Doc; element: Element }) {
  const groups = [...new Set(doc.elements.flatMap(({ group }) => group ?? []))]
  const parts = [
    doc.mode === 'carousel' && `Slide ${slideIndexAt(element.x, doc.slides.length) + 1}`,
    element.group && `Group ${groups.indexOf(element.group) + 1}`,
  ].filter(Boolean)
  return <span className="block text-xs text-muted">{parts.join(', ')}</span>
}

/** Drawn by the export renderer, so a row always shows what the canvas shows. */
function Thumbnail({ element, photo }: { element: Element; photo: Photo | undefined }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    // Waits a frame: skips the values a moving slider passes through, and rendering has to happen
    // outside React's own update.
    const frame = requestAnimationFrame(() => {
      const photos = new Map(
        photo && element.type === 'photo' && element.assetId ? [[element.assetId, photo]] : [],
      )
      setUrl(renderElement(element, photos, THUMBNAIL * 2).toDataURL())
    })
    return () => cancelAnimationFrame(frame)
  }, [element, photo])
  return (
    // Mid grey, so both white and black elements can be seen.
    <span
      style={{ width: THUMBNAIL, height: THUMBNAIL }}
      className="grid shrink-0 place-items-center overflow-hidden rounded bg-[#a3abaf]"
    >
      {url && <img src={url} alt="" draggable={false} className="max-h-full max-w-full" />}
    </span>
  )
}
