import { useState } from 'react'
import { assetIdsIn } from '@/core/elements'
import { createProject } from '@/core/factory'
import { withoutPhotos } from '@/core/templates'
import type { Doc } from '@/core/types'
import { renderThumbnail } from '@/export/exportSlides'
import { usePhotos } from '@/state/photos'
import { useTemplates } from '@/state/templates'
import { saveTemplate } from '@/storage/projects'
import { Button } from '@/ui/Button'
import { Switch } from '@/ui/Switch'

interface SaveTemplateFormProps {
  name: string
  doc: Doc
  onSaved: () => void
}

/** Saves a design to use again. */
export function SaveTemplateForm({ name: draftName, doc, onSaved }: SaveTemplateFormProps) {
  const [name, setName] = useState(draftName)
  const [keepPhotos, setKeepPhotos] = useState(false)
  const [state, setState] = useState<'ready' | 'saving' | 'failed'>('ready')
  const hasPhotos = doc.elements.some((element) => element.type === 'photo' && element.assetId)

  const save = async () => {
    setState('saving')
    try {
      const design = keepPhotos ? doc : withoutPhotos(doc)
      await usePhotos.getState().ensure(assetIdsIn(design))
      const picture = await renderThumbnail(design, usePhotos.getState().photos)
      await saveTemplate(createProject(name.trim() || draftName, design), picture)
      await useTemplates.getState().refresh()
      onSaved()
    } catch {
      setState('failed')
    }
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <label className="grid gap-1.5 text-sm font-semibold">
        Template name
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={80}
          className="h-11 min-w-0 rounded-lg border border-line bg-transparent px-3 text-base font-normal"
        />
      </label>
      {hasPhotos && (
        <div className="grid gap-1.5">
          <Switch label="Keep my photos in it" checked={keepPhotos} onChange={setKeepPhotos} />
          <p className="text-sm text-muted">
            {keepPhotos
              ? 'New drafts start with the same photos.'
              : 'The frames stay, ready for other photos.'}
          </p>
        </div>
      )}
      {state === 'failed' && (
        <p role="alert" className="text-sm text-danger">
          The template couldn’t be saved. Free up some storage and try again.
        </p>
      )}
      <Button variant="primary" type="submit" disabled={state === 'saving'}>
        Save template
      </Button>
    </form>
  )
}
