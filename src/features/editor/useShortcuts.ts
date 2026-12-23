import { useEffect } from 'react'
import { groupElements, moveElements, ungroupElements, withGroups } from '@/core/groups'
import { useEditor } from '@/state/editor'

const NUDGE: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

export function useShortcuts() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      // Leave typing, sliders and open dialogs alone.
      if (target.closest('input, textarea, select, dialog')) return
      const editor = useEditor.getState()
      const command = event.metaKey || event.ctrlKey
      const key = event.key.toLowerCase()
      const doc = editor.history.present
      const ids = editor.selectedIds
      const canEdit = doc.elements.some(
        (element) => ids.includes(element.id) && !element.locked && !element.hidden,
      )

      if (command && key === 'z') {
        if (event.shiftKey) editor.redo()
        else editor.undo()
      } else if (command && key === 'y') editor.redo()
      else if (command && key === 'd') editor.duplicateSelected()
      else if (command && key === 'g') {
        if (event.shiftKey) editor.apply((target) => ungroupElements(target, ids))
        else editor.apply((target) => groupElements(target, ids))
      } else if (command && key === 'a') {
        const free = doc.elements.filter((element) => !element.locked && !element.hidden)
        editor.selectMore(
          withGroups(
            doc,
            free.map(({ id }) => id),
          ),
        )
      } else if (key === 'escape') {
        if (editor.cropping) editor.setCropping(false)
        else editor.select(null)
      } else if (!canEdit) return
      else if (key === 'delete' || key === 'backspace') editor.removeSelected()
      else if (event.key in NUDGE && !command) {
        const [x, y] = NUDGE[event.key]!
        const step = event.shiftKey ? 10 : 1
        editor.apply((target) => moveElements(target, ids, x * step, y * step))
      } else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
