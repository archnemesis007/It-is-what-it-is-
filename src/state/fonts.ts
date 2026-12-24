import { create } from 'zustand'
import { FONTS } from '@/data/fonts'
import { addFont, listFonts, removeFont } from '@/storage/fonts'

const KEY = 'fonts'
const RECENT = 6

interface Kept {
  favourites: string[]
  /** Newest first. */
  recent: string[]
}

interface FontsState extends Kept {
  added: { family: string; name: string }[]
  refresh: () => Promise<void>
  /** Returns the family of the new font. Throws a FontError. */
  add: (file: File) => Promise<string>
  remove: (family: string) => Promise<void>
  toggleFavourite: (family: string) => void
  noteUsed: (family: string) => void
}

function kept(): Kept {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Kept>
    return { favourites: saved.favourites ?? [], recent: saved.recent ?? [] }
  } catch {
    return { favourites: [], recent: [] }
  }
}

export const useFonts = create<FontsState>()((set, get) => {
  const keep = (change: Partial<Kept>) => {
    set(change)
    const { favourites, recent } = get()
    try {
      localStorage.setItem(KEY, JSON.stringify({ favourites, recent }))
    } catch {
      // Full or blocked. They last until the app closes.
    }
  }
  return {
    ...kept(),
    added: [],
    refresh: async () => set({ added: await listFonts() }),
    add: async (file) => {
      const { family } = await addFont(file)
      await get().refresh()
      return family
    },
    remove: async (family) => {
      await removeFont(family)
      await get().refresh()
      const others = (families: string[]) => families.filter((other) => other !== family)
      keep({ favourites: others(get().favourites), recent: others(get().recent) })
    },
    toggleFavourite: (family) => {
      const { favourites } = get()
      const without = favourites.filter((other) => other !== family)
      keep({
        favourites: without.length < favourites.length ? without : [...favourites, family],
      })
    },
    noteUsed: (family) =>
      keep({
        recent: [family, ...get().recent.filter((other) => other !== family)].slice(0, RECENT),
      }),
  }
})

export const fontName = (family: string, added: FontsState['added']): string =>
  [...FONTS, ...added].find((font) => font.family === family)?.name ?? 'Missing font'
