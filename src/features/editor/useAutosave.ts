import { useCallback, useEffect, useRef, useState } from 'react'
import { renderThumbnail } from '@/export/exportSlides'
import { useEditor } from '@/state/editor'
import { usePhotos } from '@/state/photos'
import { saveProject, saveThumbnail } from '@/storage/projects'

export type SaveStatus = 'saved' | 'saving' | 'failed'

const DELAY = 700

/** Saves shortly after each edit, and at once when the page is hidden or the editor closes. */
export function useAutosave() {
  const [status, setStatus] = useState<SaveStatus>('saved')
  const pending = useRef<ReturnType<typeof setTimeout>>(undefined)

  /** Saves anything outstanding. Await it before leaving the editor. */
  const flush = useCallback(async () => {
    if (pending.current === undefined) return
    clearTimeout(pending.current)
    pending.current = undefined
    const { project, history } = useEditor.getState()
    if (!project) return
    try {
      const doc = history.present
      await saveProject({ ...project, doc, updatedAt: Date.now() })
      if (pending.current === undefined) setStatus('saved')
      await saveThumbnail(project.id, await renderThumbnail(doc, usePhotos.getState().photos))
    } catch {
      setStatus('failed')
    }
  }, [])

  useEffect(() => {
    const unsubscribe = useEditor.subscribe((state, previous) => {
      const sameProject = state.project && state.project.id === previous.project?.id
      if (!sameProject || state.history.present === previous.history.present) return
      setStatus('saving')
      clearTimeout(pending.current)
      pending.current = setTimeout(() => void flush(), DELAY)
    })
    // Phones often kill a hidden tab without warning, so this is the last reliable moment.
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      unsubscribe()
      document.removeEventListener('visibilitychange', onHide)
      void flush()
    }
  }, [flush])

  return { status, flush }
}
