import {
  AlignStartVertical,
  Blend,
  BringToFront,
  Check,
  ClipboardPaste,
  Contrast,
  Copy,
  Crop,
  Eclipse,
  Eye,
  Frame,
  GalleryThumbnails,
  Group,
  ImagePlus,
  Images,
  LayoutPanelLeft,
  LayoutTemplate,
  Lock,
  LockOpen,
  PaintBucket,
  Palette,
  PenLine,
  Proportions,
  Rainbow,
  SlidersHorizontal,
  Sparkles,
  Square,
  SquareDashedMousePointer,
  Sticker,
  SunMedium,
  Trash2,
  Type,
  Ungroup,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { fitText } from '@/canvas/text'
import { emptyFrames, patchElement } from '@/core/elements'
import { createShape, createText } from '@/core/factory'
import { artboardSize } from '@/core/geometry'
import { groupElements, isOneGroup, ungroupElements } from '@/core/groups'
import { restylePhotos } from '@/core/looks'
import { SLIDE_WIDTH, type Element } from '@/core/types'
import { useDoc, useEditor, useSelection } from '@/state/editor'
import { IconButton } from '@/ui/Button'
import { visibleSlide } from './addPhotos'
import { AdjustPanel } from './panels/AdjustPanel'
import {
  ArrangePanel,
  CurvePanel,
  FramePanel,
  OutlinePanel,
  TextPanel,
} from './panels/ElementPanels'
import { GroupPanel } from './panels/GroupPanel'
import { BackgroundPanel } from './panels/BackgroundPanel'
import { OverlayPanel } from './panels/OverlayPanel'
import { RatioPanel } from './panels/RatioPanel'
import { BlendPanel } from './panels/BlendPanel'
import { CropPanel } from './panels/CropPanel'
import { LooksPanel } from './panels/LooksPanel'
import { ShadowPanel } from './panels/ShadowPanel'
import { ShapePanel } from './panels/ShapePanel'
import { SlidesPanel } from './panels/SlidesPanel'
import { StickerPanel } from './panels/StickerPanel'
import { ViewPanel } from './panels/ViewPanel'

export type Panel =
  | 'background'
  | 'slides'
  | 'ratio'
  | 'looks'
  | 'adjust'
  | 'frame'
  | 'shadow'
  | 'blend'
  | 'text'
  | 'outline'
  | 'curve'
  | 'shape'
  | 'sticker'
  | 'overlay'
  | 'arrange'
  | 'align'
  | 'view'

const TITLES: Record<Panel, string> = {
  background: 'Background',
  slides: 'Slides',
  ratio: 'Slide shape',
  looks: 'Looks',
  adjust: 'Adjust',
  frame: 'Frame',
  shadow: 'Shadow',
  blend: 'Blend',
  text: 'Text',
  outline: 'Outline',
  curve: 'Curve',
  shape: 'Shape',
  sticker: 'Sticker',
  overlay: 'Overlay',
  arrange: 'Arrange',
  align: 'Align',
  view: 'View',
}

/** Panels that make sense for each kind of selection. Others close when the selection changes. */
const PANELS_FOR: Record<Element['type'] | 'none' | 'several', Panel[]> = {
  none: ['background', 'slides', 'ratio', 'view'],
  photo: ['looks', 'adjust', 'frame', 'shadow', 'blend', 'arrange'],
  text: ['text', 'curve', 'outline', 'shadow', 'arrange'],
  shape: ['shape', 'shadow', 'arrange'],
  sticker: ['sticker', 'shadow', 'arrange'],
  overlay: ['overlay', 'blend', 'arrange'],
  several: ['align'],
}

const SELECT_HINT = window.matchMedia('(pointer: fine)').matches
  ? 'Click things to select them, or drag a box around them.'
  : 'Tap things to select them.'

interface DockProps {
  panel: Panel | null
  setPanel: (panel: Panel | null) => void
  onPickPhotos: (targetId: string | null) => void
  /** Photos added before, on this device. */
  onOpenTray: (targetId: string | null) => void
  onOpenTemplates: () => void
  onPickSticker: () => void
  onPickOverlay: () => void
}

/** The bottom toolbar. Shows project tools, or tools for whatever is selected. */
export function Dock({
  panel,
  setPanel,
  onPickPhotos,
  onOpenTray,
  onOpenTemplates,
  onPickSticker,
  onPickOverlay,
}: DockProps) {
  const doc = useDoc()
  const selection = useSelection()
  const several = selection.length > 1
  const selected = selection.length === 1 ? selection[0]! : null
  const ids = selection.map(({ id }) => id)
  const selecting = useEditor((state) => state.selecting)
  const copiedStyle = useEditor((state) => state.copiedStyle)
  const cropping = useEditor((state) => state.cropping)
  const { add, apply, patch, setCropping, setSelecting, removeSelected, duplicateSelected } =
    useEditor.getState()

  const kind = several ? 'several' : selecting ? null : (selected?.type ?? 'none')
  const open = panel && kind && PANELS_FOR[kind].includes(panel) ? panel : null
  const tool = (id: Panel, icon: LucideIcon, label = TITLES[id]) => (
    <Tool
      icon={icon}
      label={label}
      active={open === id}
      onClick={() => setPanel(open === id ? null : id)}
    />
  )

  if (cropping && selected?.type === 'photo') {
    return (
      <div className="border-t border-line bg-panel">
        <CropPanel element={selected} />
        <Bar>
          <p className="px-3 text-sm text-muted">
            Drag to move the photo. Pinch or scroll to zoom.
          </p>
          <Tool icon={Check} label="Done" onClick={() => setCropping(false)} />
        </Bar>
      </div>
    )
  }

  const centre = () => ({
    x: (visibleSlide() + 0.5) * SLIDE_WIDTH,
    y: artboardSize(doc).height / 2,
  })
  const empty = emptyFrames(doc).length
  const locked = selected?.locked
  const oneGroup = isOneGroup(doc, ids)
  const allLocked = selection.every((element) => element.locked)
  const select = (
    <Tool icon={SquareDashedMousePointer} label="Select" onClick={() => setSelecting(true)} />
  )
  const editable = selected && !locked && !selected.hidden

  return (
    <div className="border-t border-line bg-panel">
      {open && (
        <section aria-label={TITLES[open]} className="mx-auto max-w-2xl px-4 pt-2 pb-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{TITLES[open]}</h2>
            <IconButton icon={X} label="Close panel" onClick={() => setPanel(null)} />
          </div>
          <div className="-mx-1.5 max-h-[36dvh] overflow-y-auto px-1.5 py-1">
            {open === 'background' && <BackgroundPanel />}
            {open === 'slides' && <SlidesPanel />}
            {open === 'ratio' && <RatioPanel />}
            {open === 'view' && <ViewPanel />}
            {selected?.type === 'photo' && open === 'looks' && <LooksPanel element={selected} />}
            {selected?.type === 'photo' && open === 'adjust' && <AdjustPanel element={selected} />}
            {selected?.type === 'photo' && open === 'frame' && <FramePanel element={selected} />}
            {selected && open === 'shadow' && <ShadowPanel key={selected.id} element={selected} />}
            {(selected?.type === 'photo' || selected?.type === 'overlay') && open === 'blend' && (
              <BlendPanel element={selected} />
            )}
            {selected?.type === 'overlay' && open === 'overlay' && (
              <OverlayPanel key={selected.id} element={selected} />
            )}
            {selected?.type === 'text' && open === 'text' && (
              <TextPanel key={selected.id} element={selected} />
            )}
            {selected?.type === 'text' && open === 'curve' && (
              <CurvePanel key={selected.id} element={selected} />
            )}
            {selected?.type === 'text' && open === 'outline' && (
              <OutlinePanel key={selected.id} element={selected} />
            )}
            {selected?.type === 'shape' && open === 'shape' && <ShapePanel element={selected} />}
            {selected?.type === 'sticker' && open === 'sticker' && (
              <StickerPanel key={selected.id} element={selected} />
            )}
            {selected && open === 'arrange' && <ArrangePanel element={selected} />}
            {open === 'align' && <GroupPanel ids={ids} />}
          </div>
        </section>
      )}

      <Bar>
        {selecting && (
          <>
            <p className="px-2 text-sm whitespace-nowrap text-muted" role="status">
              {several ? `${selection.length} selected` : SELECT_HINT}
            </p>
            <Tool icon={Check} label="Done" onClick={() => setSelecting(false)} />
          </>
        )}
        {several && (
          <>
            <Tool
              icon={oneGroup ? Ungroup : Group}
              label={oneGroup ? 'Ungroup' : 'Group'}
              onClick={() => {
                apply((target) =>
                  oneGroup ? ungroupElements(target, ids) : groupElements(target, ids),
                )
                setSelecting(false)
              }}
            />
            {tool('align', AlignStartVertical)}
            {copiedStyle && selection.some(({ type, locked }) => type === 'photo' && !locked) && (
              <Tool
                icon={ClipboardPaste}
                label="Paste style"
                onClick={() => apply((target) => restylePhotos(target, copiedStyle, ids))}
              />
            )}
            <Tool icon={Copy} label="Duplicate" onClick={duplicateSelected} />
            <Tool
              icon={allLocked ? LockOpen : Lock}
              label={allLocked ? 'Unlock' : 'Lock'}
              onClick={() =>
                apply((target) =>
                  ids.reduce((next, id) => patchElement(next, id, { locked: !allLocked }), target),
                )
              }
            />
            {!allLocked && <Tool icon={Trash2} label="Delete" onClick={removeSelected} />}
          </>
        )}
        {kind === 'none' && (
          <>
            <Tool
              icon={Images}
              label={empty > 0 ? `Fill ${empty} frame${empty === 1 ? '' : 's'}` : 'Photos'}
              onClick={() => onPickPhotos(null)}
            />
            <Tool icon={GalleryThumbnails} label="Tray" onClick={() => onOpenTray(null)} />
            <Tool
              icon={Type}
              label="Text"
              onClick={() => {
                add(fitText(createText({ ...centre(), width: 280, height: 50 })))
                setPanel('text')
              }}
            />
            <Tool
              icon={Square}
              label="Shape"
              onClick={() => {
                add(createShape({ ...centre(), width: 140, height: 140, fill: '#f0a63c' }))
                setPanel('shape')
              }}
            />
            <Tool icon={Sticker} label="Stickers" onClick={onPickSticker} />
            <Tool icon={SunMedium} label="Overlays" onClick={onPickOverlay} />
            <Tool icon={LayoutTemplate} label="Templates" onClick={onOpenTemplates} />
            {tool('background', PaintBucket)}
            {doc.mode === 'carousel' && tool('slides', LayoutPanelLeft)}
            {doc.mode === 'carousel' && tool('ratio', Proportions, 'Ratio')}
            {tool('view', SlidersHorizontal)}
            {doc.elements.length > 1 && select}
          </>
        )}
        {editable && !selecting && (
          <>
            {selected.type === 'photo' && (
              <>
                <Tool
                  icon={ImagePlus}
                  label={selected.assetId ? 'Replace' : 'Add photo'}
                  onClick={() => onPickPhotos(selected.id)}
                />
                <Tool
                  icon={GalleryThumbnails}
                  label="Tray"
                  onClick={() => onOpenTray(selected.id)}
                />
                {selected.assetId && (
                  <>
                    <Tool icon={Crop} label="Crop" onClick={() => setCropping(true)} />
                    {tool('looks', Sparkles)}
                    {tool('adjust', Contrast)}
                  </>
                )}
                {tool('frame', Frame)}
                {tool('shadow', Eclipse)}
                {selected.assetId && tool('blend', Blend)}
              </>
            )}
            {selected.type === 'text' && (
              <>
                {tool('text', Type, 'Edit text')}
                {tool('curve', Rainbow)}
                {tool('outline', PenLine)}
                {tool('shadow', Eclipse)}
              </>
            )}
            {selected.type === 'sticker' && (
              <>
                {tool('sticker', Palette, 'Colour')}
                {tool('shadow', Eclipse)}
              </>
            )}
            {selected.type === 'overlay' && (
              <>
                {tool('overlay', SunMedium)}
                {tool('blend', Blend)}
              </>
            )}
            {selected.type === 'shape' && (
              <>
                {tool('shape', Palette)}
                {tool('shadow', Eclipse)}
              </>
            )}
            {tool('arrange', BringToFront)}
            <Tool icon={Copy} label="Duplicate" onClick={duplicateSelected} />
          </>
        )}
        {selected?.hidden && !selecting && (
          <Tool icon={Eye} label="Show" onClick={() => patch(selected.id, { hidden: false })} />
        )}
        {selected && !selecting && (
          <Tool
            icon={locked ? LockOpen : Lock}
            label={locked ? 'Unlock' : 'Lock'}
            onClick={() => patch(selected.id, { locked: !locked })}
          />
        )}
        {selected && !selecting && !locked && (
          <Tool icon={Trash2} label="Delete" onClick={removeSelected} />
        )}
        {editable && !selecting && doc.elements.length > 1 && select}
      </Bar>
    </div>
  )
}

function Bar({ children }: { children: ReactNode }) {
  return (
    <div
      role="toolbar"
      aria-label="Editing tools"
      className="mx-auto flex w-full max-w-full items-center gap-1 overflow-x-auto border-t border-transparent bg-panel px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] [justify-content:safe_center]"
    >
      {children}
    </div>
  )
}

interface ToolProps {
  icon: LucideIcon
  label: string
  active?: boolean
  onClick: () => void
}

function Tool({ icon: Icon, label, active, onClick }: ToolProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className="flex min-w-15 shrink-0 flex-col items-center gap-1 rounded-lg px-1.5 py-2 text-xs whitespace-nowrap hover:bg-wash aria-pressed:bg-wash aria-pressed:text-accent"
    >
      <Icon size={20} strokeWidth={1.75} aria-hidden />
      {label}
    </button>
  )
}
