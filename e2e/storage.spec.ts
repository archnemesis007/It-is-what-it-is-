import { expect, test, type Page } from '@playwright/test'
import { createBlank, rampImage } from './helpers'

interface AssetRow {
  width: number
  height: number
  storedEdge?: number
  sourceHash?: string
  original: Blob
  proxy: Blob
}

interface StoredAsset {
  width: number
  height: number
  storedEdge?: number
  sourceHash?: string
  originalEdge: number
  proxyEdge: number
}

/** What is actually in the assets store, with the pixel edges of the two stored copies. */
async function storedAssets(page: Page): Promise<StoredAsset[]> {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('carousel-studio')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    const assets = await new Promise<AssetRow[]>((resolve, reject) => {
      const all = database.transaction('assets').objectStore('assets').getAll()
      all.onsuccess = () => resolve(all.result as AssetRow[])
      all.onerror = () => reject(all.error)
    })
    database.close()
    return Promise.all(
      assets.map(async ({ width, height, storedEdge, sourceHash, original, proxy }) => {
        const edges = await Promise.all(
          [original, proxy].map(async (blob) => {
            const bitmap = await createImageBitmap(blob)
            const edge = Math.max(bitmap.width, bitmap.height)
            bitmap.close()
            return edge
          }),
        )
        return {
          width,
          height,
          storedEdge,
          sourceHash,
          originalEdge: edges[0],
          proxyEdge: edges[1],
        }
      }),
    )
  })
}

test('a photo is stored once, with capped copies, however often it is imported', async ({
  page,
}) => {
  await createBlank(page, 1)
  const photo = await rampImage(page, 'big.png', 3000, 2000)
  // The very same file twice, as picking a favourite photo for two frames does.
  await page.getByTestId('photo-input').setInputFiles([photo, photo])
  // Importing a 3000 px photo takes a moment; wait until it has actually been stored.
  await expect.poll(async () => (await storedAssets(page)).length, { timeout: 30_000 }).toBe(1)
  const assets = await storedAssets(page)
  expect(assets).toHaveLength(1)
  expect(assets[0]).toMatchObject({
    width: 3000,
    height: 2000,
    storedEdge: 2048,
    originalEdge: 2048,
    proxyEdge: 1200,
  })
  expect(assets[0].sourceHash).toBeTruthy()
})

test('a full-size photo stored by an older version is shrunk when the home screen opens', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New blank' }).waitFor()
  // A photo exactly as older versions left it: untouched, and with no added fields.
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 3000
    canvas.height = 2000
    const context = canvas.getContext('2d')!
    const gradient = context.createLinearGradient(0, 0, 3000, 0)
    gradient.addColorStop(0, 'rgb(0, 90, 160)')
    gradient.addColorStop(1, 'rgb(255, 90, 160)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 3000, 2000)
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b!), 'image/png'),
    )
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('carousel-studio')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    await new Promise<void>((resolve, reject) => {
      const put = database.transaction('assets', 'readwrite').objectStore('assets').put({
        id: 'legacy-photo',
        original: blob,
        proxy: blob,
        width: 3000,
        height: 2000,
        palette: [],
        createdAt: Date.now(),
      })
      put.onsuccess = () => resolve()
      put.onerror = () => reject(put.error)
    })
    database.close()
  })

  await page.reload()
  await expect(page.getByRole('button', { name: 'New blank' })).toBeVisible()
  await expect
    .poll(async () => (await storedAssets(page))[0]?.storedEdge, { timeout: 20_000 })
    .toBe(2048)
  const [asset] = await storedAssets(page)
  // The record's size stays the upload's, for crop maths; only the stored pixels shrink.
  expect(asset).toMatchObject({ width: 3000, height: 2000, originalEdge: 2048 })
})

test('deleting a draft removes the photo only it used, straight away', async ({ page }) => {
  await createBlank(page, 1)
  await page
    .getByTestId('photo-input')
    .setInputFiles([await rampImage(page, 'draft.png', 800, 600)])
  await expect(page.getByText('Saved on this device')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Back to drafts' }).click()
  await page.getByRole('button', { name: 'Delete Untitled carousel' }).click()
  await page.getByRole('button', { name: 'Delete draft' }).click()
  await expect.poll(async () => (await storedAssets(page)).length, { timeout: 30_000 }).toBe(0)
})
