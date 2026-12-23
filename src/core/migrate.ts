import { SCHEMA_VERSION, type Element, type Project } from './types'

/**
 * Upgrades a saved project to the current schema, one version at a time. Saved drafts outlive app
 * versions, so every change to types.ts needs a step here and a test in migrate.test.ts.
 */
export function migrateProject(saved: Project): Project {
  if (saved.schemaVersion > SCHEMA_VERSION) {
    throw new Error('This project was made with a newer version of the app.')
  }
  let project = saved
  if (project.schemaVersion < 2) {
    // 2: elements can be hidden.
    project = withElements(project, 2, (element) => ({ ...element, hidden: false }))
  }
  if (project.schemaVersion < 3) {
    // 3: elements can be grouped.
    project = withElements(project, 3, (element) => ({ ...element, group: null }))
  }
  if (project.schemaVersion < 4) {
    // 4: photos can be flipped, and text can have a background.
    project = withElements(project, 4, (element) => {
      if (element.type === 'photo') return { ...element, flipX: false, flipY: false }
      return element.type === 'text' ? { ...element, background: null } : element
    })
  }
  if (project.schemaVersion < 5) {
    // 5: photos can be adjusted.
    project = withElements(project, 5, (element) =>
      element.type === 'photo'
        ? { ...element, adjustments: { exposure: 0, contrast: 0, saturation: 0 } }
        : element,
    )
  }
  return project
}

const withElements = (
  project: Project,
  schemaVersion: number,
  upgrade: (element: Element) => Element,
): Project => ({
  ...project,
  schemaVersion,
  doc: { ...project.doc, elements: project.doc.elements.map(upgrade) },
})
