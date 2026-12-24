import { BookmarkPlus } from 'lucide-react'
import { useState } from 'react'
import { canAppend } from '@/core/templates'
import { MAX_SLIDES, type Doc } from '@/core/types'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { SaveTemplateForm } from './SaveTemplateForm'
import { TemplateBrowser } from './TemplateBrowser'

interface TemplatesDialogProps {
  name: string
  doc: Doc
  onClose: () => void
  onAdd: (doc: Doc) => void
  onSaved: () => void
}

/** Templates inside a draft: add one after its last slide, or save the draft as one. */
export function TemplatesDialog({ name, doc, onClose, onAdd, onSaved }: TemplatesDialogProps) {
  const [saving, setSaving] = useState(false)
  if (saving) {
    return (
      <Dialog title="Save as a template" onClose={() => setSaving(false)}>
        <SaveTemplateForm name={name} doc={doc} onSaved={onSaved} />
      </Dialog>
    )
  }
  const room = MAX_SLIDES - doc.slides.length
  return (
    <Dialog title="Templates" onClose={onClose} className="max-w-2xl">
      {doc.elements.length > 0 && (
        <Button className="mb-5" onClick={() => setSaving(true)}>
          <BookmarkPlus size={18} aria-hidden /> Save this draft as a template
        </Button>
      )}
      {doc.mode === 'grid' ? (
        <p className="text-sm text-muted">
          A template’s slides can’t be added to a profile grid. Start a new draft from one instead.
        </p>
      ) : (
        <>
          <p className="mb-4 text-sm text-muted">
            {doc.elements.length === 0
              ? 'A template replaces these empty slides.'
              : room > 0
                ? `A template’s slides go after your last one. There is room for ${room} more.`
                : `This draft already has ${MAX_SLIDES} slides, the most there can be.`}
          </p>
          {(room > 0 || doc.elements.length === 0) && (
            <TemplateBrowser
              action="Add"
              size="h-36"
              accepts={(added) => canAppend(doc, added)}
              onUse={(_, added) => onAdd(added)}
            />
          )}
        </>
      )}
    </Dialog>
  )
}
