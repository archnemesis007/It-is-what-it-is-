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

test('dark mode follows the system colour scheme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'seamless' })).toBeVisible()
  const panel = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--color-panel').trim(),
  )
  expect(panel).toBe('#171a1c')

  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByText('Currently: Dark')).toBeVisible()
})
