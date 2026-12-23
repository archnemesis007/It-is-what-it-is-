/**
 * Snapshot undo. Documents are immutable and share unchanged elements, so a snapshot is cheap.
 *
 * A gesture (dragging a slider, resizing) calls `preview` many times and then `commit` once, which
 * makes it a single undo step however many values it passed through.
 */
export interface History<T> {
  past: T[]
  present: T
  future: T[]
  /** State before the gesture in progress, or null when there is none. */
  gestureStart: T | null
}

const LIMIT = 100

export const createHistory = <T>(present: T): History<T> => ({
  past: [],
  present,
  future: [],
  gestureStart: null,
})

export function preview<T>(history: History<T>, present: T): History<T> {
  return { ...history, present, gestureStart: history.gestureStart ?? history.present }
}

export function commit<T>(history: History<T>, present: T = history.present): History<T> {
  const before = history.gestureStart ?? history.present
  if (before === present) return { ...history, present, gestureStart: null }
  return {
    past: [...history.past, before].slice(-LIMIT),
    present,
    future: [],
    gestureStart: null,
  }
}

export function undo<T>(history: History<T>): History<T> {
  const settled = commit(history)
  const previous = settled.past.at(-1)
  if (previous === undefined) return settled
  return {
    past: settled.past.slice(0, -1),
    present: previous,
    future: [settled.present, ...settled.future],
    gestureStart: null,
  }
}

export function redo<T>(history: History<T>): History<T> {
  const settled = commit(history)
  const [next, ...future] = settled.future
  if (next === undefined) return settled
  return { past: [...settled.past, settled.present], present: next, future, gestureStart: null }
}
