/** What the user picked in Settings. `system` (the default) means Light or Dark follows the phone. */
export type Appearance = 'system' | 'light' | 'dark'

export const APPEARANCE_KEY = 'seamless-appearance'

const CHOICES: Appearance[] = ['system', 'light', 'dark']

const isAppearance = (value: string | null): value is Appearance =>
  value !== null && (CHOICES as string[]).includes(value)

export function readAppearance(): Appearance {
  try {
    const saved = localStorage.getItem(APPEARANCE_KEY)
    return isAppearance(saved) ? saved : 'system'
  } catch {
    return 'system'
  }
}

export function storeAppearance(appearance: Appearance): void {
  try {
    localStorage.setItem(APPEARANCE_KEY, appearance)
  } catch {
    // Storage can be unavailable; the choice then lasts only for this visit.
  }
}

/** The colours actually in use. */
export function resolvedAppearance(appearance: Appearance, systemDark: boolean): 'light' | 'dark' {
  return appearance === 'system' ? (systemDark ? 'dark' : 'light') : appearance
}

/**
 * Puts the choice on the page: `data-theme` drives the tokens in index.css, and the theme-color
 * meta follows the resolved colours (the phone's status bar tint in the app shell).
 */
export function applyAppearance(
  appearance: Appearance,
  systemDark: boolean = matchMedia('(prefers-color-scheme: dark)').matches,
): void {
  const root = document.documentElement
  root.dataset.theme = appearance
  root.style.colorScheme = appearance === 'system' ? 'light dark' : appearance
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute(
      'content',
      resolvedAppearance(appearance, systemDark) === 'dark' ? '#171a1c' : '#ffffff',
    )
}
