import { create } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import { duplicateElements, patchElement, removeElements, type ElementPatch } from '@/core/elements'
import { withGroups } from '@/core/groups'
import { commit, createHistory, preview, redo, undo, type History } from '@/core/history'
import type { PhotoStyle } from '@/core/looks'
import type { Doc, Element, Project } from '@/core/types'
import type { Viewport } from '@/core/viewport'

type Edit = (doc: Doc) => Doc

interface EditorState {
  /** Everything about the project except its document, which lives in `history`. */
  project: Omit<Project, 'doc'> | null
  history: History<Doc>
  /** In paint order. Usually one; more for a group or a multiple selection. */
  selectedIds: string[]
  /** True while taps add to the selection instead of replacing it. */
  selecting: boolean
  /** Chosen in the Layers panel, so it can be dragged even when something covers it. */
  selectedFromLayers: boolean
  /** True while panning a photo inside its frame. */
  cropping: boolean
  /** True while the selected photo is shown without its adjustments. */
  comparing: boolean
  /** Survives opening another draft, so a style can be carried across. */
  copiedStyle: PhotoStyle | null
  viewport: Viewport
  screen: { width: number; height: number }

  open: (project: Project) => void
  close: () => void
  /** One undoable change. */
  apply: (edit: Edit) => void
  /** A step within a continuous gesture. Call `settle` when it ends. */
  previewEdit: (edit: Edit) => void
  settle: () => void
  undo: () => void
  redo: () => void
  /** Selects one thing and the rest of its group, or nothing. */
  select: (id: string | null) => void
  /** Selects one element by itself, even inside a group. */
  selectOnly: (id: string, fromLayers?: boolean) => void
  /** Adds these to the selection. */
  selectMore: (ids: string[]) => void
  /** Adds or removes one thing, with the rest of its group. */
  toggle: (id: string) => void
  setSelecting: (selecting: boolean) => void
  setCropping: (cropping: boolean) => void
  setComparing: (comparing: boolean) => void
  copyStyle: (style: PhotoStyle) => void
  /** Adds an element on top and selects it. */
  add: (element: Element) => void
  patch: (id: string, patch: ElementPatch) => void
  previewPatch: (id: string, patch: ElementPatch) => void
  /** Deletes what is selected, except anything locked. */
  removeSelected: () => void
  duplicateSelected: () => void
  setViewport: (viewport: Viewport) => void
  setScreen: (screen: { width: number; height: number }) => void
}

const EMPTY_DOC: Doc = {
  mode: 'carousel',
  ratio: '4:5',
  slides: [{ id: 'empty' }],
  rows: 1,
  background: { type: 'solid', color: '#ffffff' },
  elements: [],
}

/** Undo can remove a selected element, which must not leave a dangling selection. */
const keepSelection = (doc: Doc, ids: string[]) =>
  ids.filter((id) => doc.elements.some((element) => element.id === id))

/** Crop mode stays open through its own edits and undo, as long as there is still a photo to crop. */
const stillCropping = (doc: Doc, { cropping, selectedIds }: EditorState) =>
  cropping &&
  doc.elements.some(
    (element) =>
      element.id === selectedIds[0] &&
      element.type === 'photo' &&
      !!element.assetId &&
      !element.locked,
  )

const inPaintOrder = (doc: Doc, ids: string[]) =>
  doc.elements.flatMap(({ id }) => (ids.includes(id) ? id : []))

export const useEditor = create<EditorState>((set, get) => {
  const travel = (move: (history: History<Doc>) => History<Doc>) =>
    set((state) => {
      const history = move(state.history)
      return {
        history,
        selectedIds: keepSelection(history.present, state.selectedIds),
        cropping: stillCropping(history.present, state),
      }
    })

  return {
    project: null,
    history: createHistory(EMPTY_DOC),
    selectedIds: [],
    selecting: false,
    selectedFromLayers: false,
    cropping: false,
    comparing: false,
    copiedStyle: null,
    viewport: { x: 0, y: 0, scale: 1 },
    screen: { width: 0, height: 0 },

    open: ({ doc, ...project }) =>
      set({
        project,
        history: createHistory(doc),
        selectedIds: [],
        selecting: false,
        cropping: false,
      }),
    close: () =>
      set({
        project: null,
        history: createHistory(EMPTY_DOC),
        selectedIds: [],
        selecting: false,
      }),

    apply: (edit) =>
      set((state) => {
        // Finish any open gesture first, so it stays its own undo step.
        const settled = commit(state.history)
        const history = commit(settled, edit(settled.present))
        return {
          history,
          selectedIds: keepSelection(history.present, state.selectedIds),
          cropping: false,
        }
      }),
    previewEdit: (edit) =>
      set(({ history }) => ({ history: preview(history, edit(history.present)) })),
    settle: () => set(({ history }) => ({ history: commit(history) })),
    undo: () => travel(undo),
    redo: () => travel(redo),

    select: (id) =>
      set((state) => {
        const selectedIds = id ? withGroups(state.history.present, [id]) : []
        return {
          selectedIds,
          // Tapping what is already selected must not lose how it was reached.
          selectedFromLayers: state.selectedFromLayers && !!id && state.selectedIds.includes(id),
          selecting: false,
          cropping: false,
          history: commit(state.history),
        }
      }),
    selectOnly: (id, selectedFromLayers = false) =>
      set((state) => ({
        selectedIds: [id],
        selectedFromLayers,
        selecting: false,
        cropping: false,
        history: commit(state.history),
      })),
    selectMore: (ids) =>
      set((state) => ({
        selectedIds: inPaintOrder(state.history.present, [...state.selectedIds, ...ids]),
        selectedFromLayers: false,
        cropping: false,
        history: commit(state.history),
      })),
    toggle: (id) =>
      set((state) => {
        const doc = state.history.present
        const unit = withGroups(doc, [id])
        const selectedIds = state.selectedIds.includes(id)
          ? state.selectedIds.filter((other) => !unit.includes(other))
          : inPaintOrder(doc, [...state.selectedIds, ...unit])
        return {
          selectedIds,
          selectedFromLayers: false,
          cropping: false,
          history: commit(state.history),
        }
      }),
    setSelecting: (selecting) => set({ selecting, cropping: false }),
    // A whole crop session is one undo step, recorded when it ends.
    setComparing: (comparing) => set({ comparing }),
    copyStyle: (copiedStyle) => set({ copiedStyle }),
    setCropping: (cropping) =>
      set((state) => ({ cropping, history: cropping ? state.history : commit(state.history) })),

    add: (element) => {
      get().apply((doc) => ({ ...doc, elements: [...doc.elements, element] }))
      set({ selectedIds: [element.id], selecting: false, selectedFromLayers: false })
    },
    patch: (id, patch) =>
      set((state) => {
        const settled = commit(state.history)
        const history = commit(settled, patchElement(settled.present, id, patch))
        return { history, cropping: stillCropping(history.present, state) }
      }),
    previewPatch: (id, patch) => get().previewEdit((doc) => patchElement(doc, id, patch)),
    removeSelected: () => {
      const { selectedIds, history, apply } = get()
      const locked = history.present.elements.flatMap((element) =>
        element.locked ? element.id : [],
      )
      const ids = selectedIds.filter((id) => !locked.includes(id))
      if (ids.length > 0) apply((doc) => removeElements(doc, ids))
      set({ selectedIds: [], selecting: false, cropping: false })
    },
    duplicateSelected: () => {
      const { selectedIds, history, apply } = get()
      if (selectedIds.length === 0) return
      const copy = duplicateElements(history.present, selectedIds)
      apply(() => copy.doc)
      set({ selectedIds: copy.ids, selecting: false, selectedFromLayers: false })
    },

    setViewport: (viewport) => set({ viewport }),
    // Opening a panel shrinks the stage. Keep the same point in the middle, or the panel would cover
    // the very element it edits.
    setScreen: (screen) =>
      set(({ screen: before, viewport }) => ({
        screen,
        viewport: {
          ...viewport,
          x: viewport.x + (screen.width - before.width) / 2,
          y: viewport.y + (screen.height - before.height) / 2,
        },
      })),
  }
})

export const useDoc = (): Doc => useEditor((state) => state.history.present)

/** Everything selected, in paint order. */
export const useSelection = (): Element[] =>
  useEditor(
    useShallow((state) =>
      state.history.present.elements.filter(({ id }) => state.selectedIds.includes(id)),
    ),
  )

/** The selected element, when there is exactly one. */
export const useSelected = (): Element | null => {
  const selection = useSelection()
  return selection.length === 1 ? selection[0]! : null
}
