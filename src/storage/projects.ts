import { assetIdsIn } from '@/core/elements'
import { newId } from '@/core/factory'
import { migrateProject } from '@/core/migrate'
import { SCHEMA_VERSION, type Project } from '@/core/types'
import { shrinkStoredOriginals } from './assets'
import { db } from './db'

export interface Draft {
  project: Project
  thumbnail: Blob | undefined
}

export async function saveProject(project: Project): Promise<void> {
  await (await db()).put('projects', project)
}

export async function loadProject(id: string): Promise<Project | undefined> {
  const saved = await (await db()).get('projects', id)
  return saved && migrateProject(saved)
}

export async function saveThumbnail(projectId: string, image: Blob): Promise<void> {
  await (await db()).put('thumbnails', image, projectId)
}

export const listDrafts = () => list('projects')

/** Designs saved to use again, in the same form as drafts. */
export const listSavedTemplates = () => list('templates')

export async function saveTemplate(template: Project, thumbnail: Blob): Promise<void> {
  await (await db()).put('templates', template)
  await saveThumbnail(template.id, thumbnail)
}

export async function deleteTemplate(id: string): Promise<void> {
  const database = await db()
  await Promise.all([database.delete('templates', id), database.delete('thumbnails', id)])
  // Freed at once: the user just deleted the only thing holding any of them.
  await removeUnusedAssets(true)
}

async function list(store: 'projects' | 'templates'): Promise<Draft[]> {
  const database = await db()
  const projects = await database.getAll(store)
  projects.sort((a, b) => b.updatedAt - a.updatedAt)
  return Promise.all(
    projects.map(async (project) => ({
      // One draft from a newer version must not stop the others from being listed.
      project: project.schemaVersion > SCHEMA_VERSION ? project : migrateProject(project),
      thumbnail: await database.get('thumbnails', project.id),
    })),
  )
}

export async function renameProject(id: string, name: string): Promise<void> {
  const project = await loadProject(id)
  if (project) await saveProject({ ...project, name })
}

export async function duplicateProject(id: string): Promise<void> {
  const database = await db()
  const project = await loadProject(id)
  if (!project) return
  const now = Date.now()
  const copy = {
    ...project,
    id: newId(),
    name: `${project.name} copy`,
    createdAt: now,
    updatedAt: now,
  }
  await saveProject(copy)
  const thumbnail = await database.get('thumbnails', id)
  if (thumbnail) await saveThumbnail(copy.id, thumbnail)
}

export async function deleteProject(id: string): Promise<void> {
  const database = await db()
  await Promise.all([database.delete('projects', id), database.delete('thumbnails', id)])
  await removeUnusedAssets(true)
}

const DAY = 24 * 60 * 60 * 1000

/**
 * Deletes photos no draft or saved template uses, and says how many went and how much they took as
 * stored. Photos are shared between duplicated drafts, so they can only be removed by checking every
 * project. Recent ones are normally kept because an editor open in another tab may still hold them in
 * its undo history; force removes them at once (a deletion the user just made, or Settings asking).
 * The database reclaims the pages a little later, so Android's size follows behind.
 */
export async function removeUnusedAssets(
  force = false,
): Promise<{ removed: number; bytes: number }> {
  const database = await db()
  const projects = [...(await database.getAll('projects')), ...(await database.getAll('templates'))]
  const used = new Set(projects.flatMap((project) => assetIdsIn(project.doc)))
  let removed = 0
  let bytes = 0
  for (const id of await database.getAllKeys('assets')) {
    if (used.has(id)) continue
    const asset = await database.get('assets', id)
    if (!asset || (!force && Date.now() - asset.createdAt <= DAY)) continue
    bytes += asset.original.size + asset.proxy.size
    await database.delete('assets', id)
    removed++
  }
  return { removed, bytes }
}

/** Brings storage back down when the home screen opens: shrinks oversized photo copies left by older
 * versions, then drops unused photos that are past their day. */
export async function tidyStorage(): Promise<void> {
  await shrinkStoredOriginals()
  await removeUnusedAssets()
}

/** Asks the browser not to evict drafts. Safari clears unprotected storage after 7 idle days. */
export async function requestPersistence(): Promise<void> {
  await navigator.storage?.persist?.()
}
