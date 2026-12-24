import { create } from 'zustand'

interface EyedropperState {
  /** Who asked for a colour from the canvas, or null if nobody is choosing one. */
  receive: ((color: string) => void) | null
  start: (receive: (color: string) => void) => void
  stop: () => void
}

/** Lets any colour control ask the canvas for a colour. */
export const useEyedropper = create<EyedropperState>((set) => ({
  receive: null,
  start: (receive) => set({ receive }),
  stop: () => set({ receive: null }),
}))
