import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { createBlank, rampImage } from './helpers'

/** Every draft and photo, as stored. */
const stored = (page: Page) =>
  page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open('carousel-studio')
      request.onsuccess = () => resolve(request.result)
    })
    const all = (store: string) =>
      new Promise<Record<string, unknown>[]>((resolve) => {
        const request = database.transaction(store).objectStore(store).getAll()
        request.onsuccess = () => resolve(request.result as Record<string, unknown>[])
      })
    const bytes = async (blob: unknown) => {
      const hash = await crypto.subtle.digest('SHA-256', await (blob as Blob).arrayBuffer())
      return [(blob as Blob).type, ...new Uint8Array(hash)].join()
    }
    const photos = []
    for (const { original, proxy, ...rest } of await all('assets')) {
      photos.push({ ...rest, original: await bytes(original), proxy: await bytes(proxy) })
    }
    const result = {
      projects: await all('projects'),
      photos,
      previews: (await all('thumbnails')).length,
    }
    database.close()
    return result
  })

test('a backup brings every draft and photo back, and never replaces anything', async ({
  page,
  browser,
}) => {
  await createBlank(page, 2)
  await page.getByTestId('photo-input').setInputFiles(await rampImage(page, 'photo.png'))
  await expect(page.getByRole('button', { name: 'Looks' })).toBeVisible()
  await page.waitForTimeout(1500)
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Open Untitled carousel' })).toBeVisible()
  const before = await stored(page)
  expect(before.photos).toHaveLength(1)

  await page.getByRole('button', { name: 'Back up' }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save backup' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^Carousel-Studio-\d{4}-\d\d-\d\d-\d{4}\.carousel$/)
  const buffer = await readFile(await download.path())
  const file = { name: 'b.carousel', mimeType: 'application/octet-stream', buffer }

  // A device that has never had the app.
  const context = await browser.newContext()
  const fresh = await context.newPage()
  await fresh.goto('/')
  const restore = fresh.getByTestId('backup-input')
  await restore.setInputFiles({ ...file, buffer: buffer.subarray(0, buffer.length - 100) })
  await expect(fresh.getByRole('alert')).toHaveText(/incomplete/)
  expect((await stored(fresh)).projects).toEqual([])
  await restore.setInputFiles(file)
  await expect(fresh.getByText('Restored 1 draft.')).toBeVisible()
  expect(await stored(fresh)).toEqual(before)
  await restore.setInputFiles(file)
  await expect(fresh.getByText('1 draft was already here.')).toBeVisible()
  expect(await stored(fresh)).toEqual(before)

  // Changed since the backup: both are kept.
  await fresh.getByRole('button', { name: 'Open Untitled carousel' }).click()
  await fresh.getByRole('button', { name: 'Shape', exact: true }).click()
  await fresh.waitForTimeout(1500)
  await fresh.goto('/')
  await restore.setInputFiles(file)
  await expect(fresh.getByText('Restored 1 draft.')).toBeVisible()
  await expect(
    fresh.getByRole('button', { name: 'Open Untitled carousel (from backup)' }),
  ).toBeVisible()
  const after = await stored(fresh)
  expect(after.projects).toHaveLength(2)
  expect(after.photos).toEqual(before.photos)
  await context.close()
})
