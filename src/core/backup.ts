import type { Project } from './types'

/**
 * A backup file: a mark, the length of the contents list, the list as JSON, then every photo end to end.
 * Unlike a ZIP, making or reading it never needs all the photos in memory at once, which would crash phones.
 */

const MARK = 'CAROUSEL'
const START = MARK.length + 4

/** Bump if an older app could not read the file. Drafts inside have their own `schemaVersion`. */
export const BACKUP_VERSION = 1

/** Numbers are positions in `parts`. */
export interface Contents {
  version: number
  drafts: { project: Project; thumbnail: number | null }[]
  photos: {
    id: string
    width: number
    height: number
    palette: string[]
    createdAt: number
    original: number
    proxy: number
  }[]
  /** Missing in backups from before designs could be saved as templates. */
  templates?: { project: Project; thumbnail: number | null }[]
  /** Missing in backups from before fonts could be added. */
  fonts?: { family: string; name: string; createdAt: number; data: number }[]
  parts: { type: string; size: number }[]
}

export function packBackup(contents: Omit<Contents, 'version' | 'parts'>, parts: Blob[]): Blob {
  const list = new TextEncoder().encode(
    JSON.stringify({
      version: BACKUP_VERSION,
      ...contents,
      parts: parts.map(({ type, size }) => ({ type, size })),
    } satisfies Contents),
  )
  const length = new DataView(new ArrayBuffer(4))
  length.setUint32(0, list.byteLength)
  return new Blob([MARK, length.buffer, list, ...parts], { type: 'application/octet-stream' })
}

export interface Backup {
  contents: Contents
  /** Reads one part into memory. */
  read: (index: number) => Promise<Blob>
}

/** Throws a message for the person if the file is not a whole backup. */
export async function openBackup(file: Blob): Promise<Backup> {
  const start = await file.slice(0, START).arrayBuffer()
  if (start.byteLength < START || new TextDecoder().decode(start.slice(0, MARK.length)) !== MARK) {
    throw new BackupError('That file isn’t a backup. Choose one that ends in .carousel.')
  }
  const first = START + new DataView(start).getUint32(MARK.length)
  let contents: Contents
  try {
    contents = JSON.parse(await file.slice(START, first).text()) as Contents
  } catch {
    throw new BackupError(DAMAGED)
  }
  if (contents.version > BACKUP_VERSION) throw new BackupError(NEWER)
  const offsets = [first]
  for (const { size } of contents.parts) offsets.push(offsets.at(-1)! + size)
  if (offsets.at(-1) !== file.size) throw new BackupError(DAMAGED)
  return {
    contents,
    read: async (index) => {
      const part = contents.parts[index]
      if (!part) throw new BackupError(DAMAGED)
      const bytes = await file.slice(offsets[index], offsets[index + 1]).arrayBuffer()
      return new Blob([bytes], { type: part.type })
    },
  }
}

export class BackupError extends Error {}

export const DAMAGED = 'That backup is incomplete. Copy the file again, or choose another.'
export const NEWER = 'That backup was made with a newer version of the app. Update, then try again.'
