import { BookmarkPlus, Copy, LayoutGrid, Plus, Settings, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { fitDocText } from '@/canvas/text'
import { APP_NAME, APP_VERSION } from '@/config/app'
import { createProject } from '@/core/factory'
import type { Doc, Project } from '@/core/types'
import { templates } from '@/data/templates'
import { renderThumbnail } from '@/export/exportSlides'
import { useTemplates } from '@/state/templates'
import {
  deleteProject,
  duplicateProject,
  listDrafts,
  renameProject,
  requestPersistence,
  saveProject,
  saveThumbnail,
  tidyStorage,
  type Draft,
} from '@/storage/projects'
import { Button, IconButton } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { BackupDialog, RestoreButton } from './Backup'
import { CreateDialog } from './CreateDialog'
import { InstallButton, UpdateNotice } from './AppShell'
import { SaveTemplateForm } from '../templates/SaveTemplateForm'
import { Strip } from '../templates/Strip'
import { TemplateBrowser } from '../templates/TemplateBrowser'

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

const when = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function HomeScreen() {
  const navigate = useNavigate()
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [creating, setCreating] = useState(false)
  const [backingUp, setBackingUp] = useState(false)
  const [deleting, setDeleting] = useState<Project | null>(null)
  const [keeping, setKeeping] = useState<Project | null>(null)
  const hasTemplates = useTemplates(({ saved }) => saved.length > 0)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(
    () =>
      listDrafts().then(setDrafts, () =>
        setError('Drafts can’t be stored in this browser. Private browsing often blocks storage.'),
      ),
    [],
  )
  useEffect(() => {
    void refresh()
    // In the background: oversized copies from older versions shrink, and unused photos past their day go.
    void tidyStorage().catch(() => undefined)
  }, [refresh])

  const start = async (name: string, doc: Doc) => {
    try {
      const project = createProject(name, await fitDocText(doc))
      await saveProject(project)
      // The editor makes one only after an edit.
      void renderThumbnail(project.doc).then((image) => saveThumbnail(project.id, image))
      void requestPersistence()
      await navigate(`/edit/${project.id}`)
    } catch {
      setError('The project couldn’t be saved on this device. Free up some storage and try again.')
    }
  }

  const change = (action: Promise<void>) =>
    void action.then(refresh, () => setError('That change couldn’t be saved. Try again.'))

  return (
    <div className="mx-auto min-h-full max-w-6xl px-4 pb-16 sm:px-6">
      {/* Sticks below the phone's status bar (the safe-area inset), never under it. */}
      <header className="sticky top-[env(safe-area-inset-top)] z-20 -mx-4 mb-2 flex items-center justify-between gap-2 border-b border-line bg-panel/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="min-w-0">
          <h1 className="text-lg leading-tight font-semibold">{APP_NAME}</h1>
          <p className="hidden text-xs text-muted sm:block">
            {templates.length} templates to start from
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <IconButton icon={Settings} label="Settings" onClick={() => void navigate('/settings')} />
          <InstallButton />
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus size={18} aria-hidden /> New blank
          </Button>
        </div>
      </header>

      <UpdateNotice />

      {error && (
        <p role="alert" className="mb-6 rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {/* Before the templates, as someone on a new phone looks for their work first. */}
      <section aria-labelledby="drafts" className="mb-12">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="drafts" className="text-2xl font-semibold">
            Drafts
          </h2>
          <span className="rounded-full bg-wash px-2 py-0.5 text-xs font-semibold text-muted">
            {drafts.length}
          </span>
          <div className="mr-auto" />
          {(drafts.length > 0 || hasTemplates) && (
            <Button onClick={() => setBackingUp(true)}>Back up</Button>
          )}
          <RestoreButton
            onRestored={() => {
              void refresh()
              void useTemplates.getState().refresh()
            }}
          />
        </div>
        {drafts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-wash/60 px-4 py-6 text-sm">
            <p className="font-medium">No drafts yet</p>
            <p className="mt-1 text-muted">
              Start blank, pick a template below, or restore a backup.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => setCreating(true)}>
                <Plus size={18} aria-hidden /> Start your first carousel
              </Button>
              <Button
                onClick={() =>
                  document.getElementById('templates')?.scrollIntoView({ behavior: 'smooth' })
                }
              >
                <LayoutGrid size={18} aria-hidden /> Browse templates
              </Button>
            </div>
          </div>
        ) : (
          <ul className="flex gap-4 overflow-x-auto pb-3">
            {drafts.map(({ project, thumbnail }) => (
              <li
                key={project.id}
                className="w-max max-w-[85vw] shrink-0 rounded-2xl border border-line bg-wash/50 p-3 shadow-sm sm:max-w-md"
              >
                <button
                  type="button"
                  onClick={() => void navigate(`/edit/${project.id}`)}
                  aria-label={`Open ${project.name}`}
                  className="block max-w-full overflow-hidden rounded-xl"
                >
                  <Strip doc={project.doc} image={thumbnail} className="h-36" />
                </button>
                <div className="mt-2 flex min-w-56 items-center">
                  <div className="min-w-0 flex-1">
                    <input
                      aria-label="Draft name"
                      defaultValue={project.name}
                      key={project.name}
                      onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
                      onBlur={(event) => {
                        const name = event.target.value.trim()
                        if (!name) event.target.value = project.name
                        else if (name !== project.name) change(renameProject(project.id, name))
                      }}
                      className="w-full truncate rounded bg-transparent text-sm font-semibold"
                    />
                    <p className="text-xs text-muted">
                      {project.doc.mode === 'grid'
                        ? `3 × ${project.doc.rows} grid`
                        : `${plural(project.doc.slides.length, 'slide')}, ${project.doc.ratio}`}
                      , {when.format(project.updatedAt)}
                    </p>
                  </div>
                  <IconButton
                    icon={BookmarkPlus}
                    label={`Save ${project.name} as a template`}
                    onClick={() => setKeeping(project)}
                  />
                  <IconButton
                    icon={Copy}
                    label={`Duplicate ${project.name}`}
                    onClick={() => change(duplicateProject(project.id))}
                  />
                  <IconButton
                    icon={Trash2}
                    label={`Delete ${project.name}`}
                    onClick={() => setDeleting(project)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="templates" className="scroll-mt-24">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <h2 id="templates" className="text-2xl font-semibold">
            Templates
          </h2>
          <span className="rounded-full bg-wash px-2 py-0.5 text-xs font-semibold text-muted">
            {templates.length}
          </span>
        </div>
        <p className="mb-4 text-sm text-muted">Tap Use to start with a copy you can edit.</p>
        <TemplateBrowser
          action="Use"
          size="h-52 sm:h-64"
          onUse={(name, doc) => void start(name, doc)}
        />
      </section>

      <footer className="mt-16 text-xs text-muted">Version {APP_VERSION}</footer>

      {creating && (
        <CreateDialog
          onClose={() => setCreating(false)}
          onCreate={(name, doc) => void start(name, doc)}
        />
      )}
      {backingUp && <BackupDialog onClose={() => setBackingUp(false)} />}
      {keeping && (
        <Dialog title="Save as a template" onClose={() => setKeeping(null)}>
          <SaveTemplateForm
            name={keeping.name}
            doc={keeping.doc}
            onSaved={() => setKeeping(null)}
          />
        </Dialog>
      )}
      {deleting && (
        <Dialog title={`Delete “${deleting.name}”?`} onClose={() => setDeleting(null)}>
          <p className="mb-5 text-sm">
            This removes the draft from this device. It can’t be undone.
          </p>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setDeleting(null)}>Keep draft</Button>
            <Button
              variant="danger"
              onClick={() => {
                change(deleteProject(deleting.id))
                setDeleting(null)
              }}
            >
              Delete draft
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
