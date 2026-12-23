import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface ViewState {
  cutLines: boolean
  snapping: boolean
  safeZones: boolean
  setView: (change: Partial<Omit<ViewState, 'setView'>>) => void
}

/**
 * How the editor looks and behaves on this device. Kept out of the document, so switching a guide
 * on or off is not an edit, cannot be undone, and can never reach an export.
 */
export const useView = create<ViewState>()(
  persist(
    (set) => ({
      cutLines: true,
      snapping: true,
      safeZones: false,
      setView: (change) => set(change),
    }),
    { name: 'carousel-studio-view' },
  ),
)
