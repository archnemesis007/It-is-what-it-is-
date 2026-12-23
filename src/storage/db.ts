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

interface Schema extends DBSchema {
  projects: { key: string; value: Project }
  assets: { key: string; value: AssetRecord }
  /** Draft previews, keyed by project id. */
  thumbnails: { key: string; value: Blob }
}

let connection: ReturnType<typeof openDB<Schema>> | undefined

export function db() {
  connection ??= openDB<Schema>('carousel-studio', 1, {
    upgrade(database) {
      database.createObjectStore('projects', { keyPath: 'id' })
      database.createObjectStore('assets', { keyPath: 'id' })
      database.createObjectStore('thumbnails')
    },
  })
  return connection
}
