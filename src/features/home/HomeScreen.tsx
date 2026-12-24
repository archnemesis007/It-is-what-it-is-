import { Copy, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { fitDocText } from '@/canvas/text'
import { APP_NAME, APP_VERSION } from '@/config/app'
import { createProject } from '@/core/factory'
import {
  instantiateTemplate,
  photoCount,
  TEMPLATE_CATEGORIES,
  type Template,
  type TemplateCategory,
} from '@/core/templates'
import type { Doc, Project } from '@/core/types'
import { templates } from '@/data/templates'
import { renderThumbnail } from '@/export/exportSlides'
import {
  deleteProject,
  duplicateProject,
  listDrafts,
  renameProject,
  requestPersistence,
  saveProject,
  saveThumbnail,
  type Draft,
} from '@/storage/projects'
import { Button, IconButton } from '@/ui/Button'
import { Choice } from '@/ui/Choice'
import { Dialog } from '@/ui/Dialog'
import { BackupDialog, RestoreButton } from './Backup'
import { CreateDialog } from './CreateDialog'
import { InstallButton, UpdateNotice } from './AppShell'
import { Strip } from './Strip'

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

const when = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function HomeScreen() {
  const navigate = useNavigate()
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [creating, setCreating] = useState(false)
  const [backingUp, setBackingUp] = useState(false)
  const [deleting, setDeleting] = useState<Project | null>(null)
  const [category, setCategory] = useState<TemplateCategory | 'All'>('All')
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

  const shown = templates.filter((item) => category === 'All' || item.category === category)

  return (
    <div className="mx-auto min-h-full max-w-6xl px-4 pb-16 sm:px-6">
      <header className="flex items-center justify-between gap-2 py-4">
        <h1 className="text-lg leading-tight font-semibold">{APP_NAME}</h1>
        <div className="flex gap-2">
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
          <h2 id="drafts" className="mr-auto text-2xl font-semibold">
            Drafts
          </h2>
          {drafts.length > 0 && <Button onClick={() => setBackingUp(true)}>Back up</Button>}
          <RestoreButton onRestored={() => void refresh()} />
        </div>
        {drafts.length === 0 ? (
          <p className="text-sm text-muted">
            None yet. Start with New blank or a template, or restore a backup.
          </p>
        ) : (
          <ul className="flex gap-5 overflow-x-auto pb-3">
            {drafts.map(({ project, thumbnail }) => (
              <li key={project.id} className="w-max max-w-[85vw] shrink-0 sm:max-w-md">
                <button
                  type="button"
                  onClick={() => void navigate(`/edit/${project.id}`)}
                  aria-label={`Open ${project.name}`}
                  className="block max-w-full overflow-hidden"
                >
                  <Strip doc={project.doc} image={thumbnail} className="h-32" />
                </button>
                <div className="mt-1 flex min-w-56 items-center">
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

      <section aria-labelledby="templates">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="templates" className="text-2xl font-semibold">
            Templates
          </h2>
          <Choice
            label="Template category"
            value={category}
            onChange={setCategory}
            options={(['All', ...TEMPLATE_CATEGORIES] as const).map((value) => ({
              value,
              label: value,
            }))}
          />
        </div>
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-10">
          {shown.map((template) => (
            <TemplateRow
              key={template.id}
              template={template}
              onUse={() => void start(template.name, instantiateTemplate(template))}
            />
          ))}
        </ul>
      </section>

      <footer className="mt-16 text-xs text-muted">Version {APP_VERSION}</footer>

      {creating && (
        <CreateDialog
          onClose={() => setCreating(false)}
          onCreate={(name, doc) => void start(name, doc)}
        />
      )}
      {backingUp && <BackupDialog onClose={() => setBackingUp(false)} />}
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

function TemplateRow({ template, onUse }: { template: Template; onUse: () => void }) {
  const [doc] = useState(() => instantiateTemplate(template))
  const [image, setImage] = useState<Blob>()
  useEffect(() => {
    let current = true
    void fitDocText(doc)
      .then((fitted) => renderThumbnail(fitted))
      .then((blob) => {
        if (current) setImage(blob)
      })
    return () => {
      current = false
    }
  }, [doc])

  return (
    <li>
      <div
        className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
        role="region"
        aria-label={`${template.name} preview`}
        tabIndex={0}
      >
        <Strip doc={doc} image={image} className="h-56 w-max max-w-none sm:h-64" />
      </div>
      <div className="mt-3 flex items-center justify-between gap-4">
        <div>
          <h3 className="font-semibold">{template.name}</h3>
          <p className="text-sm text-muted">
            {plural(template.slideCount, 'slide')}, {plural(photoCount(template), 'photo')}
          </p>
        </div>
        <Button onClick={onUse} aria-label={`Use ${template.name}`}>
          Use template
        </Button>
      </div>
    </li>
  )
}
