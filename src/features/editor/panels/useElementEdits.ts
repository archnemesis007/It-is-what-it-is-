import type { ElementPatch } from '@/core/elements'
import { useEditor } from '@/state/editor'

/** Edits for one element: `set` is a single undo step, `preview` is part of a gesture. */
export function useElementEdits(id: string) {
  const { patch, previewPatch, settle } = useEditor.getState()
  return {
    set: (change: ElementPatch) => patch(id, change),
    preview: (change: ElementPatch) => previewPatch(id, change),
    settle,
  }
}
