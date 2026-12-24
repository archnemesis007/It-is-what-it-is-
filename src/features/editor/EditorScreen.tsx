import { ArrowLeft, Eye, Layers, Maximize, Redo2, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { EditorStage } from '@/canvas/EditorStage'
import { fitDocText, loadDocFonts } from '@/canvas/text'
import { assetIdsIn } from '@/core/elements'
import { artboardSize } from '@/core/geometry'
import { SLIDE_WIDTH, type Doc } from '@/core/types'
import { fitRegion } from '@/core/viewport'
import { useBackButton } from '@/platform/back'
import { useDoc, useEditor } from '@/state/editor'
import { usePhotos } from '@/state/photos'
import { appendDoc } from '@/core/templates'
import { loadProject } from '@/storage/projects'
import { Button, IconButton } from '@/ui/Button'
import { ExportDialog } from '../export/ExportDialog'
import { PreviewDialog } from '../preview/PreviewDialog'
import { TemplatesDialog } from '../templates/TemplatesDialog'
import { addPhotos, placePhotos, visibleSlide } from './addPhotos'
import { Dock, type Panel } from './Dock'
import { LayersPanel } from './LayersPanel'
import { OverlayLibrary } from './OverlayLibrary'
import { PhotoTray } from './PhotoTray'
import { StickerLibrary } from './StickerLibrary'
import { useAutosave, type SaveStatus } from './useAutosave'
import { useShortcuts } from './useShortcuts'

const SAVE_LABEL: Record<SaveStatus, string> = {
  saved: 'Saved on this device',
  saving: 'Saving…',
  failed: 'Not saved: storage is full',
}

const isWide = window.matchMedia('(min-width: 40rem)')

export function EditorScreen() {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading')
  const [dialog, setDialog] = useState<
    'preview' | 'export' | 'stickers' | 'overlays' | 'tray' | 'templates' | null
  >(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [layersOpen, setLayersOpen] = useState(false)
  const [notice, setNotice] = useState<{ text: string; busy?: boolean } | null>(null)
  const project = useEditor((editor) => editor.project)
  const doc = useDoc()
  const { status, flush } = useAutosave()
  useShortcuts()

  useEffect(() => {
    let current = true
    const load = async () => {
      const found = projectId ? await loadProject(projectId) : undefined
      if (!found) throw new Error('No such project')
      await Promise.all([
        usePhotos.getState().ensure(assetIdsIn(found.doc)),
        loadDocFonts(found.doc),
      ])
      if (!current) return
      useEditor.getState().open(found)
      setState('ready')
    }
    load().catch(() => {
      if (current) setState('missing')
    })
    return () => {
      current = false
    }
  }, [projectId])

  const fileInput = useRef<HTMLInputElement>(null)
  const pickTarget = useRef<string | null>(null)
  /** The frame that a photo from the tray goes in. */
  const [trayTarget, setTrayTarget] = useState<string | null>(null)
  const pickPhotos = useCallback((targetId: string | null) => {
    pickTarget.current = targetId
    fileInput.current?.click()
  }, [])
  const openPanel = useCallback((next: Panel | null) => {
    setPanel(next)
    // A phone has no room for both.
    if (next && !isWide.matches) setLayersOpen(false)
  }, [])
  const editText = useCallback(() => openPanel('text'), [openPanel])
  const toggleLayers = () => {
    if (!layersOpen && !isWide.matches) setPanel(null)
    setLayersOpen(!layersOpen)
  }

  const leave = () => void flush().then(() => navigate('/'))
  useBackButton(() => {
    const { cropping, selectedIds, setCropping, select } = useEditor.getState()
    if (cropping) setCropping(false)
    else if (panel) setPanel(null)
    else if (layersOpen && !isWide.matches) setLayersOpen(false)
    else if (selectedIds.length > 0) select(null)
    else leave()
  })

  const addTemplate = async (added: Doc) => {
    const { apply, history, screen, setViewport } = useEditor.getState()
    const first = history.present.elements.length > 0 ? history.present.slides.length : 0
    await usePhotos.getState().ensure(assetIdsIn(added))
    const fitted = await fitDocText(added)
    apply((current) => appendDoc(current, fitted))
    const { height } = artboardSize(useEditor.getState().history.present)
    // Otherwise nothing seems to have happened.
    setViewport(fitRegion({ x: first * SLIDE_WIDTH, y: 0, width: SLIDE_WIDTH, height }, screen, 32))
  }

  const receiveFiles = async (files: File[]) => {
    if (files.length === 0) return
    const count = files.length === 1 ? 'photo' : `${files.length} photos`
    setNotice({ text: `Adding ${count}…`, busy: true })
    try {
      const failed = await addPhotos(files, pickTarget.current)
      setNotice(
        failed.length > 0
          ? { text: `Couldn’t read ${failed.join(', ')}. Save as JPG or PNG and try again.` }
          : null,
      )
    } catch {
      setNotice({ text: 'Not enough storage for those photos. Delete some drafts and try again.' })
    }
  }

  if (state === 'missing') {
    return (
      <main className="grid h-full place-content-center gap-4 p-6 text-center">
        <p>This project isn’t on this device. Drafts stay in the browser they were made in.</p>
        <Link to="/" className="font-semibold text-accent underline">
          Back to your drafts
        </Link>
      </main>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-1 border-b border-line px-2 py-1.5">
        <IconButton icon={ArrowLeft} label="Back to drafts" onClick={leave} />
        <div className="mr-auto hidden min-w-0 px-1 sm:block">
          <h1 className="truncate text-sm font-semibold">{project?.name}</h1>
          <p className="text-xs text-muted" aria-live="polite">
            {SAVE_LABEL[status]}
          </p>
        </div>
        <HistoryButtons />
        <FitButton />
        <IconButton
          icon={Layers}
          label="Layers"
          aria-pressed={layersOpen}
          onClick={toggleLayers}
          className="aria-pressed:bg-wash aria-pressed:text-accent"
        />
        <IconButton icon={Eye} label="Preview" onClick={() => setDialog('preview')} />
        <Button
          variant="primary"
          className="ml-auto sm:ml-1"
          onClick={() => {
            useEditor.getState().select(null)
            setDialog('export')
          }}
        >
          Export
        </Button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <main className="relative min-h-0 min-w-0 flex-1 bg-workspace">
          {state === 'ready' && <EditorStage onPickPhoto={pickPhotos} onEditText={editText} />}
          {(notice || status === 'failed') && (
            <div
              role="status"
              className="absolute inset-x-4 top-4 mx-auto flex w-fit max-w-lg items-center gap-3 rounded-lg bg-ink px-4 py-2.5 text-sm text-white"
            >
              {notice?.text ?? SAVE_LABEL.failed}
              {notice && !notice.busy && (
                <button type="button" className="underline" onClick={() => setNotice(null)}>
                  Dismiss
                </button>
              )}
            </div>
          )}
        </main>
        {layersOpen && state === 'ready' && <LayersPanel onClose={() => setLayersOpen(false)} />}
      </div>

      <Dock
        panel={panel}
        setPanel={openPanel}
        onPickPhotos={pickPhotos}
        onOpenTray={(targetId) => {
          setTrayTarget(targetId)
          setDialog('tray')
        }}
        onOpenTemplates={() => setDialog('templates')}
        onPickSticker={() => setDialog('stickers')}
        onPickOverlay={() => setDialog('overlays')}
      />

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        data-testid="photo-input"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])]
          event.target.value = ''
          void receiveFiles(files)
        }}
      />

      {dialog === 'preview' && <PreviewDialog onClose={() => setDialog(null)} />}
      {dialog === 'templates' && project && (
        <TemplatesDialog
          name={project.name}
          doc={doc}
          onClose={() => setDialog(null)}
          onAdd={(added) => {
            setDialog(null)
            void addTemplate(added)
          }}
          onSaved={() => {
            setDialog(null)
            setNotice({ text: 'Saved. It’s with the other templates, under Yours.' })
          }}
        />
      )}
      {dialog === 'tray' && (
        <PhotoTray
          single={trayTarget !== null}
          onClose={() => setDialog(null)}
          onPicked={(assetIds) => {
            setDialog(null)
            void placePhotos(assetIds, trayTarget)
          }}
        />
      )}
      {dialog === 'stickers' && (
        <StickerLibrary
          onClose={() => setDialog(null)}
          onAdded={() => {
            setDialog(null)
            openPanel('sticker')
          }}
        />
      )}
      {dialog === 'overlays' && (
        <OverlayLibrary
          onClose={() => setDialog(null)}
          onAdded={() => {
            setDialog(null)
            openPanel('overlay')
          }}
        />
      )}
      {dialog === 'export' && <ExportDialog onClose={() => setDialog(null)} />}
    </div>
  )
}

function HistoryButtons() {
  const { undo, redo } = useEditor.getState()
  const canUndo = useEditor(({ history }) => history.past.length > 0 || !!history.gestureStart)
  const canRedo = useEditor(({ history }) => history.future.length > 0)
  return (
    <>
      <IconButton icon={Undo2} label="Undo" disabled={!canUndo} onClick={undo} />
      <IconButton icon={Redo2} label="Redo" disabled={!canRedo} onClick={redo} />
    </>
  )
}

/** Switches between the whole panorama and the slide being worked on. */
function FitButton() {
  const doc = useDoc()
  const [showingAll, setShowingAll] = useState(false)
  const toggle = () => {
    const { screen, setViewport } = useEditor.getState()
    const board = artboardSize(doc)
    const region = showingAll
      ? { x: visibleSlide() * SLIDE_WIDTH, y: 0, width: SLIDE_WIDTH, height: board.height }
      : { x: 0, y: 0, ...board }
    setViewport(fitRegion(region, screen, 32))
    setShowingAll(!showingAll)
  }
  return (
    <IconButton
      icon={Maximize}
      label={showingAll ? 'Zoom to one slide' : 'Show all slides'}
      onClick={toggle}
    />
  )
}
