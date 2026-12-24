import { newId } from '@/core/factory'
import { db, type FontRecord } from './db'

/** Fonts added from a file. Documents store the family, and never the file. */

const PREFIX = 'added-'

/** A message for the person. */
export class FontError extends Error {}

const ready = new Map<string, Promise<void>>()

async function register({ family, data }: Pick<FontRecord, 'family' | 'data'>): Promise<void> {
  document.fonts.add(await new FontFace(family, await data.arrayBuffer()).load())
}

/** Makes an added font usable on this page. Does nothing for the app's own, or for one that is gone. */
export function readyFont(family: string): Promise<void> {
  if (!family.startsWith(PREFIX)) return Promise.resolve()
  let loading = ready.get(family)
  if (!loading) {
    loading = db()
      .then((database) => database.get('fonts', family))
      .then(async (font) => {
        // It may still come back, from a backup.
        if (font) await register(font)
        else ready.delete(family)
      })
      .catch(() => void ready.delete(family))
    ready.set(family, loading)
  }
  return loading
}

export async function listFonts(): Promise<FontRecord[]> {
  const fonts = await (await db()).getAll('fonts')
  return fonts.toSorted((a, b) => a.name.localeCompare(b.name))
}

export async function addFont(file: File): Promise<FontRecord> {
  const start = new Uint8Array(await file.slice(0, 2).arrayBuffer())
  if (start[0] === 0x50 && start[1] === 0x4b) {
    throw new FontError('That is a ZIP. Open it in your files app, then choose the font inside.')
  }
  const name = file.name.replace(/\.[^.]+$/, '').replaceAll('_', ' ')
  const same = (await listFonts()).find(
    (font) => font.name === name && font.data.size === file.size,
  )
  if (same) return same
  const font: FontRecord = {
    family: PREFIX + newId(),
    name,
    data: new Blob([await file.arrayBuffer()], { type: file.type }),
    createdAt: Date.now(),
  }
  try {
    await register(font)
  } catch {
    throw new FontError('That file isn’t a font. Choose one that ends in .ttf, .otf or .woff2.')
  }
  ready.set(font.family, Promise.resolve())
  await (await db()).add('fonts', font)
  return font
}

/** Refuses while a draft uses it, as that text would change its look. */
export async function removeFont(family: string): Promise<void> {
  const database = await db()
  const user = (await database.getAll('projects')).find(({ doc }) =>
    doc.elements.some((element) => element.type === 'text' && element.fontFamily === family),
  )
  if (user) throw new FontError(`“${user.name}” uses this font. Change its text first.`)
  await database.delete('fonts', family)
}
