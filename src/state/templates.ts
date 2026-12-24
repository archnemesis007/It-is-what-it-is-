import { create } from 'zustand'
import { deleteTemplate, listSavedTemplates, type Draft } from '@/storage/projects'

const KEY = 'templates'

function kept(): string[] {
  try {
    const { favourites } = JSON.parse(localStorage.getItem(KEY) ?? '{}') as {
      favourites?: string[]
    }
    return favourites ?? []
  } catch {
    return []
  }
}

interface TemplatesState {
  /** Ids of ready-made and saved templates. */
  favourites: string[]
  /** Designs saved on this device, newest first. */
  saved: Draft[]
  refresh: () => Promise<void>
  remove: (id: string) => Promise<void>
  toggleFavourite: (id: string) => void
}

export const useTemplates = create<TemplatesState>()((set, get) => {
  const keep = (favourites: string[]) => {
    set({ favourites })
    try {
      localStorage.setItem(KEY, JSON.stringify({ favourites }))
    } catch {
      // Full or blocked. They last until the app closes.
    }
  }
  return {
    favourites: kept(),
    saved: [],
    refresh: async () => set({ saved: await listSavedTemplates() }),
    remove: async (id) => {
      await deleteTemplate(id)
      keep(get().favourites.filter((other) => other !== id))
      await get().refresh()
    },
    toggleFavourite: (id) => {
      const { favourites } = get()
      keep(
        favourites.includes(id) ? favourites.filter((other) => other !== id) : [id, ...favourites],
      )
    },
  }
})
