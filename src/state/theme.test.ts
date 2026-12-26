import { afterEach, expect, test, vi } from 'vitest'
import {
  APPEARANCE_KEY,
  applyAppearance,
  readAppearance,
  resolvedAppearance,
  storeAppearance,
} from './theme'

const storage = new Map<string, string>()

afterEach(() => {
  storage.clear()
  vi.unstubAllGlobals()
})

test('the choice defaults to following the phone, and a saved choice is read back', () => {
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  })
  expect(readAppearance()).toBe('system')
  storeAppearance('dark')
  expect(storage.get(APPEARANCE_KEY)).toBe('dark')
  expect(readAppearance()).toBe('dark')
  // Anything unexpected in storage falls back to following the phone.
  storage.set(APPEARANCE_KEY, 'sepia')
  expect(readAppearance()).toBe('system')
})

test('storage being unavailable still defaults to following the phone', () => {
  vi.stubGlobal('localStorage', {
    getItem: () => {
      throw new Error('blocked')
    },
    setItem: () => {
      throw new Error('blocked')
    },
  })
  expect(readAppearance()).toBe('system')
  expect(() => storeAppearance('light')).not.toThrow()
})

test('an explicit choice wins over the phone setting', () => {
  expect(resolvedAppearance('system', true)).toBe('dark')
  expect(resolvedAppearance('system', false)).toBe('light')
  expect(resolvedAppearance('light', true)).toBe('light')
  expect(resolvedAppearance('dark', false)).toBe('dark')
})

test('applying a choice sets the theme attribute and the status bar colour', () => {
  const meta = {
    content: '',
    setAttribute(_name: string, value: string) {
      this.content = value
    },
  }
  const root = { dataset: {} as Record<string, string>, style: {} as Record<string, string> }
  vi.stubGlobal('document', {
    documentElement: root,
    querySelector: () => meta,
  })
  applyAppearance('dark', false)
  expect(root.dataset.theme).toBe('dark')
  expect(root.style.colorScheme).toBe('dark')
  expect(meta.content).toBe('#171a1c')
  applyAppearance('system', false)
  expect(root.dataset.theme).toBe('system')
  expect(root.style.colorScheme).toBe('light dark')
  expect(meta.content).toBe('#ffffff')
})
