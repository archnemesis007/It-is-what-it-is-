import { expect, test } from '@playwright/test'
import { createBlank } from './helpers'

interface Call {
  method: string
  options: { name?: string; type?: string; uri?: string; files?: string[]; first?: boolean }
}
declare global {
  interface Window {
    calls: Call[]
    failOn: string
  }
}

/** Stands in for the Android half. scripts/android/test-update.mjs tries the real one. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.calls = []
    window.failOn = ''
    const methods = ['save', 'remove', 'stage', 'share'].map((name) => ({ name, rtype: 'promise' }))
    Object.assign(window, {
      androidBridge: { postMessage() {} },
      Capacitor: {
        PluginHeaders: [{ name: 'Slides', methods }],
        nativePromise: async (_plugin: string, method: string, options: Call['options']) => {
          window.calls.push({ method, options })
          if (window.failOn && options.name?.includes(window.failOn)) throw new Error('full')
          return method === 'stage' ? { file: options.name } : { uri: `saved:${options.name}` }
        },
      },
    })
  })
})

const back = 'window.dispatchEvent(new Event("nativeback", { cancelable: true }))'

test('the app saves slides so that slide 1 comes first, or saves none', async ({ page }) => {
  await createBlank(page, 3)
  await page.getByRole('button', { name: 'Export' }).click()
  const save = page.getByRole('button', { name: 'Save to gallery' })
  await expect(page.getByRole('button', { name: 'Download ZIP' })).toBeHidden()
  await save.click()
  await expect(page.getByText('Saved 3 slides to your gallery')).toBeVisible()
  const calls = () => page.evaluate(() => window.calls.splice(0))
  expect((await calls()).map(({ options }) => options.name)).toEqual([
    'Untitled-carousel-03.jpg',
    'Untitled-carousel-02.jpg',
    'Untitled-carousel-01.jpg',
  ])

  await page.getByRole('button', { name: 'Share' }).click()
  await expect.poll(() => page.evaluate(() => window.calls.at(-1)?.method)).toBe('share')
  const shared = await calls()
  expect(shared.map(({ options }) => options.first)).toEqual([true, false, false, undefined])
  expect(shared.at(-1)!.options).toEqual({
    files: ['slide-01.jpg', 'slide-02.jpg', 'slide-03.jpg'],
    type: 'image/jpeg',
  })

  await page.evaluate(() => (window.failOn = '-02'))
  await save.click()
  await expect(page.getByText('The slides couldn’t be saved')).toBeVisible()
  expect((await calls()).at(-1)).toEqual({
    method: 'remove',
    options: { uri: 'saved:Untitled-carousel-03.jpg' },
  })
})

test('Back closes one thing at a time, then goes home, then leaves the app', async ({ page }) => {
  await createBlank(page, 1)
  await page.getByRole('button', { name: 'Shape' }).click()
  await page.getByRole('button', { name: 'Export' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  // False means the app dealt with it.
  expect(await page.evaluate(back)).toBe(false)
  await expect(dialog).toBeHidden()
  const home = page.getByRole('button', { name: 'New blank' })
  await expect
    .poll(async () => {
      if (await home.isVisible()) return true
      await page.evaluate(back)
      return home.isVisible()
    })
    .toBe(true)
  await expect(page.getByRole('button', { name: 'Open Untitled carousel' })).toBeVisible()
  expect(await page.evaluate(back)).toBe(true)
})
