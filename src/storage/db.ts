import { openDB, type DBSchema } from 'idb'
import type { Project } from '@/core/types'

export interface AssetRecord {
  id: string
  /** Untouched upload. Only read when exporting. */
  original: Blob
  /** Small copy used while editing, so 20 phone photos do not exhaust mobile memory. */
  proxy: Blob
  /** Size of the original in px, after EXIF rotation. */
  width: number
  height: number
  palette: string[]
  createdAt: number
}

/** A font someone added from a file. */
export interface FontRecord {
  /** What documents store. */
  family: string
  name: string
  data: Blob
  createdAt: number
}

interface Schema extends DBSchema {
  projects: { key: string; value: Project }
  assets: { key: string; value: AssetRecord }
  /** Draft previews, keyed by project id. */
  thumbnails: { key: string; value: Blob }
  fonts: { key: string; value: FontRecord }
}

let connection: ReturnType<typeof openDB<Schema>> | undefined

export function db() {
  connection ??= openDB<Schema>('carousel-studio', 2, {
    // Never change what an earlier version made: people's work is in it. Only add a step.
    upgrade(database, from) {
      if (from < 1) {
        database.createObjectStore('projects', { keyPath: 'id' })
        database.createObjectStore('assets', { keyPath: 'id' })
        database.createObjectStore('thumbnails')
      }
      if (from < 2) database.createObjectStore('fonts', { keyPath: 'family' })
    },
    // Another tab has a newer version of the app, which cannot start until this one lets go.
    blocking(_current, _wanted, event) {
      ;(event.target as IDBDatabase).close()
      connection = undefined
    },
  })
  return connection
}
