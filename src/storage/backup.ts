import { BackupError, NEWER, openBackup, packBackup, type Contents } from '@/core/backup'
import { assetIdsIn } from '@/core/elements'
import { newId } from '@/core/factory'
import { migrateProject } from '@/core/migrate'
import { SCHEMA_VERSION, type Project } from '@/core/types'
import { db } from './db'
import { listDrafts, listSavedTemplates, saveThumbnail, type Draft } from './projects'

/** Every draft and saved template with their photos, and every added font, in one file. */
export async function makeBackup(): Promise<{ file: Blob; drafts: number; templates: number }> {
  const database = await db()
  const parts: Blob[] = []
  const add = (blob: Blob) => parts.push(blob) - 1
  const saved = [await listDrafts(), await listSavedTemplates()]
  const pack = ({ project, thumbnail }: Draft) => ({
    project,
    thumbnail: thumbnail ? add(thumbnail) : null,
  })
  const [drafts, templates] = saved.map((group) => group.map(pack)) as [Packed[], Packed[]]
  const photos: Contents['photos'] = []
  for (const id of new Set(saved.flat().flatMap(({ project }) => assetIdsIn(project.doc)))) {
    const asset = await database.get('assets', id)
    if (!asset) continue
    photos.push({ ...asset, original: add(asset.original), proxy: add(asset.proxy) })
  }
  const fonts = (await database.getAll('fonts')).map((font) => ({ ...font, data: add(font.data) }))
  return {
    file: packBackup({ drafts, templates, photos, fonts }, parts),
    drafts: drafts.length,
    templates: templates.length,
  }
}

type Packed = Contents['drafts'][number]

export interface Restored {
  added: number
  /** Drafts that are here already, exactly as in the backup. */
  same: number
  /** Saved templates added. */
  templates: number
}

/**
 * Adds the drafts in a backup. Never replaces one: a draft that has changed since then is added beside it.
 * Each draft is saved after its photos, so if storage runs out, those already added are complete.
 */
export async function restoreBackup(file: Blob): Promise<Restored> {
  const { contents, read } = await openBackup(file)
  const templates = contents.templates ?? []
  if (
    [...contents.drafts, ...templates].some(({ project }) => project.schemaVersion > SCHEMA_VERSION)
  ) {
    throw new BackupError(NEWER)
  }
  const database = await db()
  const photos = new Map(contents.photos.map((photo) => [photo.id, photo]))
  const result: Restored = { added: 0, same: 0, templates: 0 }
  for (const font of contents.fonts ?? []) {
    if ((await database.getKey('fonts', font.family)) !== undefined) continue
    await database.put('fonts', { ...font, data: await read(font.data) })
  }
  /** Returns whether it was added, or was here already. */
  const restore = async (
    store: 'projects' | 'templates',
    { project: packed, thumbnail }: Packed,
  ) => {
    const project = migrateProject(packed)
    const here = await database.get(store, project.id)
    if (here?.updatedAt === project.updatedAt) return false
    for (const id of assetIdsIn(project.doc)) {
      const photo = photos.get(id)
      if (!photo || (await database.getKey('assets', id)) !== undefined) continue
      const [original, proxy] = [await read(photo.original), await read(photo.proxy)]
      await database.put('assets', { ...photo, original, proxy })
    }
    const restored: Project = here
      ? { ...project, id: newId(), name: `${project.name} (from backup)` }
      : project
    if (thumbnail !== null) await saveThumbnail(restored.id, await read(thumbnail))
    await database.put(store, restored)
    return true
  }
  // Oldest first, so that a restore cut short can be run again without losing the order.
  for (const draft of contents.drafts.toReversed()) {
    if (await restore('projects', draft)) result.added++
    else result.same++
  }
  for (const template of templates.toReversed()) {
    if (await restore('templates', template)) result.templates++
  }
  return result
}
