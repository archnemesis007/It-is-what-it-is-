import { expect, test } from '@playwright/test'
import { createBlank, rampImage } from './helpers'

test('settings show storage, and removing unused photos frees them at once', async ({ page }) => {
  await createBlank(page, 1)
  await page.getByTestId('photo-input').setInputFiles([await rampImage(page, 'keep.png', 800, 600)])
  await expect(page.getByText('Saved on this device')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Back to drafts' }).click()

  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await expect(page.getByText(/Photos stored: 1 \(0 not used/)).toBeVisible()

  // A photo nothing uses, created just now: the daily tidy would keep it, Settings must not.
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('carousel-studio')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    const blob = new Blob(['x'], { type: 'image/png' })
    await new Promise<void>((resolve, reject) => {
      const put = database.transaction('assets', 'readwrite').objectStore('assets').put({
        id: 'unused-photo',
        original: blob,
        proxy: blob,
        width: 10,
        height: 10,
        palette: [],
        createdAt: Date.now(),
      })
      put.onsuccess = () => resolve()
      put.onerror = () => reject(put.error)
    })
    database.close()
  })

  await page.reload()
  await expect(page.getByText(/Photos stored: 2 \(1 not used/)).toBeVisible()
  await page.getByRole('button', { name: 'Remove unused photos' }).click()
  await expect(page.getByText(/Removed 1 unused photo/)).toBeVisible()
  await expect(page.getByText(/Photos stored: 1 \(0 not used/)).toBeVisible()
})

const panel = (page: import('@playwright/test').Page) =>
  page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--color-panel').trim(),
  )

test('appearance follows the phone, and an explicit Light or Dark choice sticks', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'seamless' })).toBeVisible()
  expect(await panel(page)).toBe('#171a1c')

  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByRole('radio', { name: 'System' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByText('Currently: Dark (your phone’s setting)')).toBeVisible()

  // Picking Light wins over the phone's dark setting, and survives a reload.
  await page.getByRole('radio', { name: 'Light' }).click()
  expect(await panel(page)).toBe('#fff')
  await expect(page.getByText('Currently: Light')).toBeVisible()
  await page.reload()
  expect(await panel(page)).toBe('#fff')
  // Reload keeps us on Settings, still showing the saved choice.
  await expect(page.getByRole('radio', { name: 'Light' })).toHaveAttribute('aria-checked', 'true')

  // Back to System, and the phone's dark setting takes over again.
  await page.getByRole('radio', { name: 'System' }).click()
  expect(await panel(page)).toBe('#171a1c')
})

test('Dark can be picked while the phone is light', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'seamless' })).toBeVisible()
  expect(await panel(page)).toBe('#fff')

  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('radio', { name: 'Dark' }).click()
  expect(await panel(page)).toBe('#171a1c')
  await expect(page.getByText('Currently: Dark')).toBeVisible()
  await page.reload()
  expect(await panel(page)).toBe('#171a1c')
})
