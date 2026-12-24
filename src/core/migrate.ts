import { SCHEMA_VERSION, type Adjustments, type Element, type Project, type Shadow } from './types'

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
        ? {
            ...element,
            adjustments: { exposure: 0, contrast: 0, saturation: 0 } as Adjustments,
          }
        : element,
    )
  }
  if (project.schemaVersion < 6) {
    // 6: the rest of the photo sliders.
    const added = {
      brightness: 0,
      highlights: 0,
      shadows: 0,
      vibrance: 0,
      warmth: 0,
      tint: 0,
      fade: 0,
      grain: 0,
      vignette: 0,
      sharpen: 0,
      blur: 0,
    }
    project = withElements(project, 6, (element) =>
      element.type === 'photo'
        ? { ...element, adjustments: { ...added, ...element.adjustments } }
        : element,
    )
  }
  if (project.schemaVersion < 7) {
    // 7: photos can have a look.
    project = withElements(project, 7, (element) =>
      element.type === 'photo' ? { ...element, look: null } : element,
    )
  }
  if (project.schemaVersion < 8) {
    // 8: photos can be straightened or fitted, and borders have styles and a chin.
    project = withElements(project, 8, (element) =>
      element.type === 'photo'
        ? {
            ...element,
            crop: { ...element.crop, angle: 0, fit: false },
            border: { ...element.border, style: 'solid', chin: 0 },
          }
        : element,
    )
  }
  if (project.schemaVersion < 9) {
    // 9: shadows keep a distance and an angle, so that one at distance 0 still knows its direction.
    project = withElements(project, 9, (element) => {
      if (!element.shadow) return element
      const { x, y, ...shadow } = element.shadow as Shadow & { x: number; y: number }
      const distance = Math.hypot(x, y)
      const angle = distance ? ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360 : 90
      return { ...element, shadow: { ...shadow, distance, angle } }
    })
  }
  if (project.schemaVersion < 10) {
    // 10: stickers. Nothing to change, but older versions of the app cannot draw them.
    project = { ...project, schemaVersion: 10 }
  }
  if (project.schemaVersion < 11) {
    // 11: stickers that show a number.
    project = withElements(project, 11, (element) =>
      element.type === 'sticker' ? { ...element, number: null } : element,
    )
  }
  if (project.schemaVersion < 12) {
    // 12: overlays, and photos and textures as backgrounds. Nothing to change.
    project = { ...project, schemaVersion: 12 }
  }
  if (project.schemaVersion < 13) {
    // 13: text can be bold, italic, underlined, crossed out, in another case and outlined.
    project = withElements(project, 13, (element) =>
      element.type === 'text'
        ? {
            ...element,
            bold: false,
            italic: false,
            underline: false,
            strike: false,
            letterCase: 'typed',
            outline: null,
          }
        : element,
    )
  }
  if (project.schemaVersion < 14) {
    // 14: text can be curved, stacked or a gradient.
    project = withElements(project, 14, (element) =>
      element.type === 'text'
        ? { ...element, gradient: null, flow: 'straight', curve: 120 }
        : element,
    )
  }
  if (project.schemaVersion < 15) {
    // 15: more shapes, lines and borders on shapes. Gradients can be round and have uneven colours.
    project = withElements(project, 15, (element) =>
      element.type === 'shape'
        ? { ...element, border: { width: 0, color: '#ffffff', style: 'solid', chin: 0 } }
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
